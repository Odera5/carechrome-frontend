import React, { useState, useEffect, useCallback } from "react";
import { AnimatePresence } from "framer-motion";
import { Calendar as CalendarIcon, Clock, User, Phone, FileText, CheckCircle, Trash2, Edit2, Plus, AlertCircle, Bell, RefreshCcw } from "lucide-react";
import api from "../../services/api";
import {
  getDashboardSummary,
  patchDashboardSummaryCache,
} from "../../services/dashboardSummary";
import Toast from "../Toast";
import AppointmentForm from "./AppointmentForm";
import { getEntityId } from "../../utils/entityId";
import Button from "../ui/Button";
import Input from "../ui/Input";
import { Card, CardContent } from "../ui/Card";
import ConfirmModal from "../ui/ConfirmModal";
import usePersistentState from "../../hooks/usePersistentState";
import { getStoredUserObject } from "../../utils/authStorage";

const parseAppointmentCalendarDate = (value) => {
  const [year, month, day] = String(value || "")
    .split("T")[0]
    .split("-")
    .map(Number);

  return year && month && day
    ? new Date(year, month - 1, day)
    : new Date(value);
};

export default function AppointmentSchedule({ patientId = null }) {
  const APPOINTMENTS_PER_PAGE = 24;
  const storedUser = getStoredUserObject() || {};
  const canCompleteAppointment =
    storedUser.role === "admin" ||
    storedUser.role === "branch_manager" ||
    storedUser.role === "doctor" ||
    storedUser.role === "nurse";
  const [appointments, setAppointments] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: APPOINTMENTS_PER_PAGE,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [uiState, setUiState, clearUiState] = usePersistentState(
    `carechrome:draft:appointment-schedule:${patientId || "general"}`,
    { showForm: false, editingAppointmentId: null, selectedDate: "" },
  );
  const { showForm, editingAppointmentId, selectedDate } = uiState;
  const currentPage = pagination.page || 1;
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [toast, setToast] = useState({ show: false, message: "", type: "" });
  const [confirmConfig, setConfirmConfig] = useState(null);

  const isTodayAppointment = useCallback((value) => {
    if (!value) return false;
    const date = new Date(value);
    const now = new Date();
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
    );
  }, []);

  const isSameCalendarDay = useCallback((left, right) => {
    if (!left || !right) return false;
    const leftDate = new Date(left);
    const rightDate = new Date(right);
    return (
      leftDate.getFullYear() === rightDate.getFullYear() &&
      leftDate.getMonth() === rightDate.getMonth() &&
      leftDate.getDate() === rightDate.getDate()
    );
  }, []);

  const refreshDashboardSummary = useCallback(() => {
    getDashboardSummary({ forceRefresh: true }).catch(() => {
      // sidebar and dashboard already got the optimistic update
    });
  }, []);

  const adjustAppointmentSummary = useCallback(({ scheduledDelta = 0, todayDelta = 0 }) => {
    if (!scheduledDelta && !todayDelta) return;

    patchDashboardSummaryCache((current) => {
      if (!current) return current;

      const nextScheduled = Math.max(
        0,
        (current.appointments?.scheduled || 0) + scheduledDelta,
      );
      const nextToday = Math.max(
        0,
        (current.appointments?.today || 0) + todayDelta,
      );

      return {
        ...current,
        appointments: {
          ...current.appointments,
          scheduled: nextScheduled,
          today: nextToday,
        },
      };
    });
  }, []);

  const fetchAppointments = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (patientId) params.append("patientId", patientId);
      if (selectedDate) {
        params.append("startDate", selectedDate);
        params.append("endDate", selectedDate);
      }
      params.append("status", "scheduled");
      params.append("sort", "upcoming");
      params.append("page", String(currentPage));
      params.append("limit", String(APPOINTMENTS_PER_PAGE));

      const response = await api.get(`/appointments?${params}`);
      setAppointments(response.data?.data || []);
      setPagination((current) => ({
        ...current,
        page: response.data?.page || current.page,
        limit: response.data?.limit || current.limit,
        total: response.data?.total || 0,
        totalPages: response.data?.totalPages || 1,
      }));
    } catch (error) {
      setToast({ show: true, message: error.response?.data?.message || "Failed to fetch appointments", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [currentPage, patientId, selectedDate]);

  useEffect(() => { fetchAppointments(); }, [fetchAppointments]);
  useEffect(() => {
    setPagination((current) => ({ ...current, page: 1 }));
  }, [patientId, selectedDate]);

  useEffect(() => {
    if (!editingAppointmentId) {
      setEditingAppointment(null);
      return;
    }

    const matchedAppointment = appointments.find(
      (item) => getEntityId(item) === editingAppointmentId,
    );
    setEditingAppointment(matchedAppointment || null);
  }, [appointments, editingAppointmentId]);

  const executeDelete = useCallback(async (id) => {
    try {
      const deletedAppointment = appointments.find(
        (appointment) => getEntityId(appointment) === id,
      );
      await api.delete(`/appointments/${id}`);
      setAppointments((current) =>
        current.filter((appointment) => getEntityId(appointment) !== id),
      );
      setPagination((current) => {
        const nextTotal = Math.max(0, current.total - 1);
        const nextTotalPages = Math.max(1, Math.ceil(nextTotal / APPOINTMENTS_PER_PAGE));
        return {
          ...current,
          total: nextTotal,
          totalPages: nextTotalPages,
        };
      });
      adjustAppointmentSummary({
        scheduledDelta: -1,
        todayDelta: deletedAppointment && isTodayAppointment(deletedAppointment.appointmentDate) ? -1 : 0,
      });
      refreshDashboardSummary();
      setToast({ show: true, message: "Appointment cancelled", type: "success" });
    } catch (error) {
      setToast({ show: true, message: error.response?.data?.message || "Failed to cancel", type: "error" });
    }
  }, [adjustAppointmentSummary, appointments, isTodayAppointment, refreshDashboardSummary]);

  const handleDelete = (id) => {
    setConfirmConfig({
      title: "Cancel Appointment",
      message: "Are you sure you want to cancel this appointment?",
      confirmText: "Cancel Appointment",
      danger: true,
      onConfirm: () => executeDelete(id)
    });
  };

  const handleComplete = useCallback(async (id) => {
    try {
      const completedAppointment = appointments.find(
        (appointment) => getEntityId(appointment) === id,
      );
      await api.put(`/appointments/${id}`, { status: "completed" });
      setAppointments((current) => current.filter((appointment) => getEntityId(appointment) !== id));
      setPagination((current) => {
        const nextTotal = Math.max(0, current.total - 1);
        const nextTotalPages = Math.max(1, Math.ceil(nextTotal / APPOINTMENTS_PER_PAGE));
        return {
          ...current,
          total: nextTotal,
          totalPages: nextTotalPages,
        };
      });
      adjustAppointmentSummary({
        scheduledDelta: -1,
        todayDelta: completedAppointment && isTodayAppointment(completedAppointment.appointmentDate) ? -1 : 0,
      });
      refreshDashboardSummary();
      setToast({ show: true, message: "Appointment marked as completed", type: "success" });
    } catch (error) {
      setToast({ show: true, message: error.response?.data?.message || "Failed to complete appointment", type: "error" });
    }
  }, [adjustAppointmentSummary, appointments, isTodayAppointment, refreshDashboardSummary]);

  const handleFormSuccess = (savedAppointment, previousAppointment = null) => {
    const wasToday = previousAppointment && isTodayAppointment(previousAppointment.appointmentDate);
    const isToday = savedAppointment && isTodayAppointment(savedAppointment.appointmentDate);
    const scheduledDelta = previousAppointment ? 0 : 1;
    const todayDelta = previousAppointment
      ? (isToday ? 1 : 0) - (wasToday ? 1 : 0)
      : isToday
        ? 1
        : 0;

    if (savedAppointment) {
      setAppointments((current) => {
        const currentWithoutSaved = current.filter(
          (appointment) => getEntityId(appointment) !== getEntityId(savedAppointment),
        );

        if (selectedDate && !isSameCalendarDay(savedAppointment.appointmentDate, selectedDate)) {
          return currentWithoutSaved;
        }

        return [savedAppointment, ...currentWithoutSaved];
      });
    }

    adjustAppointmentSummary({ scheduledDelta, todayDelta });
    refreshDashboardSummary();
    clearUiState();
    setEditingAppointment(null);
    setPagination((current) => ({ ...current, page: 1 }));
    fetchAppointments();
    setToast({ show: true, message: editingAppointment ? "Appointment updated" : "Appointment scheduled", type: "success" });
  };

  const getStatusStyle = (status) => {
    const styles = {
      scheduled: "bg-blue-100 text-blue-800 border-blue-200",
      arrived: "bg-indigo-100 text-indigo-800 border-indigo-200",
      completed: "bg-emerald-100 text-emerald-800 border-emerald-200",
      cancelled: "bg-red-100 text-red-800 border-red-200",
      no_show: "bg-amber-100 text-amber-800 border-amber-200",
    };
    return styles[status] || "bg-slate-100 text-slate-800 border-slate-200";
  };

  const getTypeLabel = (type) => {
    const labels = {
      checkup: "General Check-up", cleaning: "Cleaning", filling: "Filling",
      extraction: "Extraction", root_canal: "Root Canal", other: "Other",
    };
    return labels[type] || type;
  };

  const getReminderMeta = (appointment) => {
    if (!appointment?.reminderEnabled) {
      if (appointment?.reminderStatus === "plan_locked") {
        return {
          label: "Pro locked",
          className: "bg-amber-100 text-amber-800 border-amber-200",
        };
      }
      if (appointment?.reminderStatus === "no_email") {
        return {
          label: "No email",
          className: "bg-rose-100 text-rose-700 border-rose-200",
        };
      }
      return null;
    }

    const statusMap = {
      scheduled: {
        label: "Reminder queued",
        className: "bg-sky-100 text-sky-700 border-sky-200",
      },
      queued: {
        label: "Reminder queued",
        className: "bg-sky-100 text-sky-700 border-sky-200",
      },
      sent: {
        label: "Reminder sent",
        className: "bg-emerald-100 text-emerald-700 border-emerald-200",
      },
      partial: {
        label: "Partial delivery",
        className: "bg-amber-100 text-amber-800 border-amber-200",
      },
      sent_24h: {
        label: "24h sent",
        className: "bg-indigo-100 text-indigo-700 border-indigo-200",
      },
      sent_final: {
        label: "Final sent",
        className: "bg-emerald-100 text-emerald-700 border-emerald-200",
      },
      failed: {
        label: "Reminder failed",
        className: "bg-rose-100 text-rose-700 border-rose-200",
      },
    };

    return statusMap[appointment.reminderStatus] || statusMap.scheduled;
  };

  const getConfirmationMeta = (appointment) => {
    const statusMap = {
      pending: {
        label: "Pending reply",
        className: "bg-slate-100 text-slate-700 border-slate-200",
      },
      confirmed: {
        label: "Confirmed",
        className: "bg-emerald-100 text-emerald-700 border-emerald-200",
      },
      reschedule_requested: {
        label: "Reschedule requested",
        className: "bg-amber-100 text-amber-700 border-amber-200",
      },
      no_response: {
        label: "No response",
        className: "bg-rose-100 text-rose-700 border-rose-200",
      },
    };

    return statusMap[appointment?.patientConfirmationStatus] || statusMap.pending;
  };

  const formatRequestedRescheduleDate = (value) => {
    if (!value) return "";
    return new Date(value).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const canModifyAppointment = (status) => !["arrived", "completed", "cancelled", "no_show"].includes(status);

  if (showForm) {
    return <AppointmentForm patientId={patientId} appointment={editingAppointment} draftStorageKey={`carechrome:draft:appointment-form:${editingAppointmentId || patientId || "new"}`} onSuccess={handleFormSuccess} onCancel={() => { clearUiState(); setEditingAppointment(null); }} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 bg-white p-6 rounded-2xl shadow-sm border border-surface-200">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mb-2">Appointments</h2>
          <p className="text-sm text-slate-500 max-w-xl">
             Upcoming schedule. Appointments disappear from this view once marked as completed, or when checked in to the waiting room on their scheduled date.
          </p>
        </div>
        <Button onClick={() => { setEditingAppointment(null); setUiState((current) => ({ ...current, showForm: true, editingAppointmentId: null })); }} className="w-full sm:w-auto shadow-md">
          <Plus size={18} className="mr-2" /> Schedule Visit
        </Button>
      </div>

      <div className="flex flex-wrap gap-4 items-center">
        <div className="w-full sm:w-72">
          <Input type="date" label="Filter by Date" icon={CalendarIcon} value={selectedDate} onChange={(e) => setUiState((current) => ({ ...current, selectedDate: e.target.value }))} className="bg-white" />
        </div>
        {selectedDate && (
          <Button variant="ghost" size="sm" onClick={() => setUiState((current) => ({ ...current, selectedDate: "" }))} className="mt-6 text-slate-500 hover:bg-slate-200">
             Clear Date Filter
          </Button>
        )}
      </div>

      {loading ? (
        <div className="py-20 text-center text-slate-500 flex flex-col items-center">
           <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-t-transparent mb-4"></div>
           Loading scheduled appointments...
        </div>
      ) : appointments.length === 0 ? (
        <Card className="bg-slate-50/50 border-dashed border-2">
          <CardContent className="py-16 text-center text-slate-500 flex flex-col items-center gap-3">
            <CalendarIcon size={48} className="text-slate-300" />
            <p className="text-lg font-medium text-slate-700">No appointments found</p>
            <p className="text-sm max-w-sm mx-auto">There are no upcoming visits scheduled matching this criteria.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence>
              {appointments.map((apt) => (
                <div key={getEntityId(apt)}>
                  <Card className="h-full hover:shadow-md transition-shadow relative overflow-hidden group">
                    <div className={`absolute top-0 left-0 w-1.5 h-full ${getStatusStyle(apt.status).split(' ')[0]}`} />
                    <CardContent className="p-5 pl-7 pt-5 flex flex-col h-full gap-4">
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0 min-h-[10rem] flex-1 flex flex-col">
                        <h3 className="line-clamp-2 font-bold text-slate-900 text-lg leading-tight break-words">
                          {apt.patientId?.name || "Unknown Patient"}
                        </h3>
                        <p className="text-xs font-semibold text-primary-600 mt-1 uppercase tracking-wider">{getTypeLabel(apt.appointmentType)}</p>
                        {apt.patientId?.phone && (
                          <a
                            href={`tel:${apt.patientId.phone}`}
                            className="mt-2 inline-flex items-center gap-2 whitespace-nowrap text-sm text-slate-600 hover:text-primary-700"
                          >
                            <Phone size={14} className="shrink-0 text-slate-400" />
                            <span>{apt.patientId.phone}</span>
                          </a>
                        )}
                        <div className="mt-auto space-y-1 pt-2">
                          <div className="h-6">
                            {getReminderMeta(apt) && (
                              <span className={`inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[10px] font-bold uppercase tracking-wider ${getReminderMeta(apt).className}`}>
                                <Bell size={12} />
                                {getReminderMeta(apt).label}
                              </span>
                            )}
                          </div>
                          <div className="h-6">
                            {(apt.reminderEnabled || apt.patientConfirmationStatus !== "pending") && (
                              <span className={`inline-flex h-6 items-center rounded-full border px-2.5 text-[10px] font-bold uppercase tracking-wider ${getConfirmationMeta(apt).className}`}>
                                {getConfirmationMeta(apt).label}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span className={`shrink-0 mr-1 text-[10px] font-bold px-2 py-1 rounded-full border uppercase tracking-wider ${getStatusStyle(apt.status)}`}>
                        {apt.status}
                      </span>
                    </div>

                      <div className="space-y-2 mt-auto">
                        <div className="flex items-center text-sm text-slate-600 font-medium">
                          <CalendarIcon size={16} className="mr-3 text-slate-400 shrink-0" />
                          {parseAppointmentCalendarDate(apt.appointmentDate).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                      </div>
                      <div className="flex items-center text-sm text-slate-600">
                        <Clock size={16} className="mr-3 text-slate-400 shrink-0" />
                        {apt.timeSlot} <span className="text-slate-400 ml-1">({apt.duration} min)</span>
                      </div>
                        {apt.notes && (
                          <div className="flex items-start text-sm text-slate-600 mt-2">
                            <FileText size={16} className="mr-3 text-slate-400 mt-0.5 shrink-0" />
                            <p className="line-clamp-2 text-xs italic bg-slate-50 p-2 rounded-lg w-full border border-slate-100">{apt.notes}</p>
                          </div>
                        )}
                        {apt.patientConfirmationStatus === "reschedule_requested" && (
                          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                            <div className="flex items-start gap-2">
                              <RefreshCcw size={16} className="mt-0.5 shrink-0 text-amber-700" />
                              <div className="space-y-1">
                                <p className="font-semibold">Patient requested a new appointment time</p>
                                <p className="text-xs">
                                  Preferred date: {formatRequestedRescheduleDate(apt.patientRequestedRescheduleDate) || "Not provided"}
                                </p>
                                <p className="text-xs">
                                  Preferred time: {apt.patientRequestedRescheduleTime || "Not provided"}
                                </p>
                                {apt.patientRequestedRescheduleNote && (
                                  <p className="text-xs italic text-amber-800">
                                    Note: {apt.patientRequestedRescheduleNote}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                    {/* Touch devices & Hover state actions */}
                    <div className="flex items-center gap-2 pt-4 mt-2 border-t border-slate-100 lg:opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                      {canModifyAppointment(apt.status) ? (
                        <>
                          <Button variant="ghost" size="sm" onClick={() => { setEditingAppointment(apt); setUiState((current) => ({ ...current, showForm: true, editingAppointmentId: getEntityId(apt) })); }} className="flex-1 text-slate-600 hover:text-blue-600 px-2">
                            <Edit2 size={16} />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(getEntityId(apt))} className="flex-1 text-slate-600 hover:text-red-600 hover:bg-red-50 px-2">
                            <Trash2 size={16} />
                          </Button>
                          {canCompleteAppointment && (
                            <Button variant="ghost" size="sm" onClick={() => handleComplete(getEntityId(apt))} className="flex-2 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 hover:text-emerald-700 px-3">
                              <CheckCircle size={16} className="mr-1.5" /> <span className="hidden sm:inline">Complete</span>
                            </Button>
                          )}
                        </>
                      ) : (
                        <div className="flex items-center text-xs text-slate-400 italic py-1.5 w-full justify-center">
                           <AlertCircle size={14} className="mr-1.5" /> Closed schedule
                        </div>
                      )}
                    </div>
                  </CardContent>
                  </Card>
                </div>
              ))}
            </AnimatePresence>
          </div>
          {pagination.total > 0 && (
            <Card className="border-0 shadow-sm bg-white mt-6">
              <CardContent className="p-4 flex min-h-[76px] flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-sm font-medium text-slate-600">
                  Showing <strong className="text-slate-900">{((currentPage - 1) * APPOINTMENTS_PER_PAGE) + 1}-{Math.min(((currentPage - 1) * APPOINTMENTS_PER_PAGE) + appointments.length, pagination.total)}</strong> of <strong className="text-slate-900">{pagination.total}</strong> appointments
                </p>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => setPagination((current) => ({ ...current, page: Math.max(1, current.page - 1) }))} disabled={currentPage === 1} className="bg-white">Previous</Button>
                  <span className="text-sm font-bold text-slate-700 px-2 lg:px-4 whitespace-nowrap">{currentPage} / {Math.max(1, pagination.totalPages || 1)}</span>
                  <Button variant="outline" size="sm" onClick={() => setPagination((current) => ({ ...current, page: Math.min(Math.max(1, current.totalPages || 1), current.page + 1) }))} disabled={currentPage >= Math.max(1, pagination.totalPages || 1)} className="bg-white">Next</Button>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {toast.show && <Toast message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, show: false })} duration={3000} />}
      <ConfirmModal 
        isOpen={!!confirmConfig} 
        onClose={() => setConfirmConfig(null)} 
        {...confirmConfig} 
      />
    </div>
  );
}
