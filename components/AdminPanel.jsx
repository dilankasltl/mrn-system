'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Trash2,
  Edit3,
  Shield,
  Users,
  Building,
  Check,
  Loader2,
  X,
  MessageCircle,
  QrCode,
  RefreshCw,
  LogOut,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export default function AdminPanel({
  departments,
  onRefreshDepartments,
  mrns,
  onSelectMRN,
  onRefreshMRNs,
  dhammikaNiranjanAccess: initialDhammikaAccess = true,
  dhammikaDeptHeadAccess: initialDhammikaDeptHeadAccess = true,
  onAccessSettingChanged,
}) {
  const [showModal, setShowModal] = useState(false);
  const [editingDeptId, setEditingDeptId] = useState(null);
  const [deletingAll, setDeletingAll] = useState(false);

  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptCategory, setDeptCategory] = useState('Operations');
  const [supervisors, setSupervisors] = useState(['']);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [dhammikaAccess, setDhammikaAccess] = useState(initialDhammikaAccess);
  const [dhammikaDeptHeadAccess, setDhammikaDeptHeadAccess] = useState(initialDhammikaDeptHeadAccess);
  const [togglingAccess, setTogglingAccess] = useState(false);
  const [togglingDeptHeadAccess, setTogglingDeptHeadAccess] = useState(false);

  useEffect(() => {
    setDhammikaAccess(initialDhammikaAccess);
  }, [initialDhammikaAccess]);

  useEffect(() => {
    setDhammikaDeptHeadAccess(initialDhammikaDeptHeadAccess);
  }, [initialDhammikaDeptHeadAccess]);

  const handleToggleDhammikaAccess = async () => {
    const nextVal = !dhammikaAccess;
    setTogglingAccess(true);
    setMsg('');
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'admin',
          dhammikaNiranjanAccess: nextVal,
          updatedBy: 'System Admin',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update access setting');
      }
      setDhammikaAccess(data.dhammikaNiranjanAccess);
      setMsg(`✅ ${data.message}`);
      if (onAccessSettingChanged) onAccessSettingChanged(data.dhammikaNiranjanAccess, undefined);
    } catch (err) {
      setMsg(`❌ ${err.message || 'Error updating setting'}`);
    } finally {
      setTogglingAccess(false);
    }
  };

  const handleToggleDhammikaDeptHeadAccess = async () => {
    const nextVal = !dhammikaDeptHeadAccess;
    setTogglingDeptHeadAccess(true);
    setMsg('');
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'admin',
          dhammikaDeptHeadAccess: nextVal,
          updatedBy: 'System Admin',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update Department Head access setting');
      }
      setDhammikaDeptHeadAccess(data.dhammikaDeptHeadAccess);
      setMsg(`✅ ${data.message}`);
      if (onAccessSettingChanged) onAccessSettingChanged(undefined, data.dhammikaDeptHeadAccess);
    } catch (err) {
      setMsg(`❌ ${err.message || 'Error updating setting'}`);
    } finally {
      setTogglingDeptHeadAccess(false);
    }
  };

  // WhatsApp Gateway Connection State (for Admin QR Reconnect)
  const [waStatus, setWaStatus] = useState({
    loading: true,
    isConnected: false,
    state: 'checking',
    senderPhone: '+94716295330',
    niranjanPhone: '+94777726392',
    vinodPhone: '+919003874004',
    qrBase64: null,
    error: '',
  });
  const [waActionLoading, setWaActionLoading] = useState(false);

  const fetchWhatsAppStatus = useCallback(async (forceQr = false) => {
    try {
      const res = await fetch(`/api/whatsapp${forceQr ? '?qr=1' : ''}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to check WhatsApp status');
      }
      setWaStatus({
        loading: false,
        isConnected: data.isConnected,
        state: data.state,
        senderPhone: data.senderPhone || '+94716295330',
        niranjanPhone: data.niranjanPhone || '+94777726392',
        vinodPhone: data.vinodPhone || '+919003874004',
        qrBase64: data.qr?.qrBase64 || null,
        error: '',
      });
    } catch (err) {
      setWaStatus((prev) => ({
        ...prev,
        loading: false,
        error: err.message || 'Could not reach WhatsApp gateway',
      }));
    }
  }, []);

  useEffect(() => {
    fetchWhatsAppStatus();
  }, [fetchWhatsAppStatus]);

  // Auto-poll every 5s when disconnected so QR refreshes & detects scan automatically
  useEffect(() => {
    if (waStatus.loading || waStatus.isConnected) return;
    const timer = setInterval(() => {
      fetchWhatsAppStatus(true);
    }, 5000);
    return () => clearInterval(timer);
  }, [waStatus.loading, waStatus.isConnected, fetchWhatsAppStatus]);

  const handleDisconnectWhatsApp = async () => {
    if (!confirm('Are you sure you want to disconnect WhatsApp (+94716295330) and generate a new QR code?')) return;
    setWaActionLoading(true);
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to disconnect');
      }
      setTimeout(() => fetchWhatsAppStatus(true), 1500);
    } catch (err) {
      setWaStatus((prev) => ({ ...prev, error: err.message }));
    } finally {
      setWaActionLoading(false);
    }
  };

  // Delete all MRNs (Admin only)
  const handleDeleteAllMRNs = async () => {
    if (!confirm('⚠️ Are you sure you want to DELETE ALL MRNs? This action CANNOT be undone!')) return;
    if (!confirm('This will permanently remove ALL Material Request Notes from the system. Type OK to confirm.')) return;

    setDeletingAll(true);
    setMsg('');
    try {
      const res = await fetch('/api/mrn?role=admin', { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to delete all MRNs');
      }
      setMsg(`✅ ${data.message}`);
      if (onRefreshMRNs) onRefreshMRNs();
    } catch (err) {
      setMsg(`❌ ${err.message || 'Error deleting MRNs'}`);
    } finally {
      setDeletingAll(false);
    }
  };

  // Open modal for creating new department
  const handleOpenAddModal = () => {
    setEditingDeptId(null);
    setDeptName('');
    setDeptCode('');
    setDeptCategory('Operations');
    setSupervisors(['']);
    setShowModal(true);
  };

  // Open modal for editing existing department & supervisors
  const handleOpenEditModal = (dept) => {
    setEditingDeptId(dept._id);
    setDeptName(dept.name);
    setDeptCode(dept.code || '');
    setDeptCategory(dept.category || 'Operations');
    const existingSups = (dept.supervisors || []).map((s) => s.name);
    setSupervisors(existingSups.length > 0 ? existingSups : ['']);
    setShowModal(true);
  };

  // Add supervisor row in form
  const handleAddSupervisorField = () => {
    setSupervisors([...supervisors, '']);
  };

  const handleSupervisorChange = (index, val) => {
    const updated = [...supervisors];
    updated[index] = val;
    setSupervisors(updated);
  };

  const handleRemoveSupervisorField = (index) => {
    if (supervisors.length <= 1) return;
    setSupervisors(supervisors.filter((_, i) => i !== index));
  };

  // Submit Department (Create or Update)
  const handleSubmitDepartment = async (e) => {
    e.preventDefault();
    setMsg('');
    if (!deptName.trim()) return;

    setLoading(true);
    try {
      const validSupervisors = supervisors
        .filter((s) => s.trim() !== '')
        .map((s) => ({ name: s.trim() }));

      const url = editingDeptId ? `/api/departments/${editingDeptId}` : '/api/departments';
      const method = editingDeptId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: deptName.trim(),
          code: deptCode.trim() || undefined,
          category: deptCategory,
          supervisors: validSupervisors,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Operation failed');
      }

      setMsg(
        editingDeptId
          ? `Department ${deptName} updated with ${validSupervisors.length} Department Head(s)!`
          : `Department ${deptName} created with ${validSupervisors.length} Department Head(s)!`
      );
      setShowModal(false);
      onRefreshDepartments();
    } catch (err) {
      setMsg(err.message || 'Error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="TVS SUN-TWS" className="h-10 w-auto object-contain bg-white px-2 py-0.5 rounded-xl border border-slate-700" />
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1 bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 rounded-lg">
                <Shield className="w-4 h-4" />
              </span>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Administrator Console</h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Manage departments and assign Department Heads (1, 2, or 3+ per department).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleDeleteAllMRNs}
            disabled={deletingAll}
            className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow transition active:scale-95"
          >
            <Trash2 className="w-4 h-4" />
            {deletingAll ? 'Deleting...' : 'Delete All MRNs'}
          </button>
          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-xl shadow transition active:scale-95"
          >
            <Plus className="w-4 h-4" />
            Add Department
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs rounded-2xl font-semibold">
          {msg}
        </div>
      )}

      {/* Temporary Access Control: Mr. Dhammika Acting for Mr. Niranjan */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`p-2.5 rounded-2xl shrink-0 ${
                dhammikaAccess
                  ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
              }`}
            >
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Temporary Access: Mr. Dhammika (Acting for Mr. Niranjan)
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    dhammikaAccess
                      ? 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {dhammikaAccess ? 'ACTIVE — Dual Approval Enabled' : 'OFF — Dept. Head Only'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {dhammikaAccess
                  ? 'Currently ON: Both Mr. Niranjan and Mr. Dhammika receive WhatsApp messages & Portal Management Review access. Either can approve to forward to Mr. Vinod.'
                  : 'Currently OFF: Only Mr. Niranjan receives Management Review WhatsApp messages & access. Mr. Dhammika has Department Head access only.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleDhammikaAccess}
            disabled={togglingAccess}
            className={`px-4 py-2.5 text-xs font-bold rounded-xl shadow transition shrink-0 active:scale-95 disabled:opacity-50 ${
              dhammikaAccess
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
          >
            {togglingAccess
              ? 'Updating...'
              : dhammikaAccess
              ? 'Disable Temporary Access'
              : 'Enable Temporary Access'}
          </button>
        </div>

        {/* Department Head Approval Control: Mr. Dhammika */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`p-2.5 rounded-2xl shrink-0 ${
                dhammikaDeptHeadAccess
                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
              }`}
            >
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Department Head WhatsApp Alerts: Mr. Dhammika
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    dhammikaDeptHeadAccess
                      ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {dhammikaDeptHeadAccess ? 'ACTIVE — WhatsApp Alerts On' : 'OFF — Portal Login Only'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {dhammikaDeptHeadAccess
                  ? 'Currently ACTIVE: Mr. Dhammika receives WhatsApp notifications for his departments and can approve via WhatsApp or Portal.'
                  : 'Currently OFF: Mr. Dhammika will NOT receive Department Head WhatsApp notifications, but can still approve by logging into the Portal.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleDhammikaDeptHeadAccess}
            disabled={togglingDeptHeadAccess}
            className={`px-4 py-2.5 text-xs font-bold rounded-xl shadow transition shrink-0 active:scale-95 disabled:opacity-50 ${
              dhammikaDeptHeadAccess
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-amber-600 hover:bg-amber-500 text-white'
            }`}
          >
            {togglingDeptHeadAccess
              ? 'Updating...'
              : dhammikaDeptHeadAccess
              ? 'Turn Off WhatsApp Alerts'
              : 'Turn On WhatsApp Alerts'}
          </button>
        </div>
      </div>

      {/* WhatsApp Notification Gateway & QR Reconnect Panel */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`p-2.5 rounded-2xl shrink-0 ${
                waStatus.isConnected
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
              }`}
            >
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  WhatsApp Notification Gateway
                </h3>
                {waStatus.loading ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500">
                    <Loader2 className="w-3 h-3 animate-spin" /> Checking...
                  </span>
                ) : waStatus.isConnected ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <CheckCircle2 className="w-3 h-3" /> Connected ({waStatus.senderPhone})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
                    <AlertTriangle className="w-3 h-3" /> Disconnected ({waStatus.state})
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Sender: <strong className="font-mono text-slate-700 dark:text-slate-300">{waStatus.senderPhone}</strong>
                {' • '}Mr. Niranjan: <span className="font-mono">{waStatus.niranjanPhone}</span>
                {' • '}Mr. Vinod: <span className="font-mono">{waStatus.vinodPhone}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchWhatsAppStatus(!waStatus.isConnected)}
              disabled={waStatus.loading}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${waStatus.loading ? 'animate-spin' : ''}`} />
              Refresh Status
            </button>
            {waStatus.isConnected && (
              <button
                type="button"
                onClick={handleDisconnectWhatsApp}
                disabled={waActionLoading}
                className="flex items-center gap-1.5 px-3 py-2 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/80 text-xs font-bold rounded-xl transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                {waActionLoading ? 'Disconnecting...' : 'Re-link / Logout'}
              </button>
            )}
          </div>
        </div>

        {waStatus.error && (
          <div className="mt-3 p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-700 dark:text-red-300">
            ⚠️ {waStatus.error}
          </div>
        )}

        {/* QR Code Reconnect Section (automatically appears when logged out / disconnected) */}
        {!waStatus.loading && !waStatus.isConnected && (
          <div className="mt-4 p-4 sm:p-5 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/70 rounded-2xl flex flex-col sm:flex-row items-center gap-5">
            <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-200 shrink-0 flex items-center justify-center w-44 h-44">
              {waStatus.qrBase64 ? (
                <img
                  src={waStatus.qrBase64}
                  alt="Scan WhatsApp QR Code"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center text-center text-slate-400 gap-2">
                  <QrCode className="w-8 h-8 animate-pulse" />
                  <span className="text-[11px] font-medium">Loading QR Code...</span>
                </div>
              )}
            </div>
            <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
              <div className="font-bold text-sm text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <QrCode className="w-4 h-4" /> WhatsApp Disconnected — Scan QR to Reconnect
              </div>
              <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300">
                <li>Open <strong>WhatsApp</strong> on phone <strong>{waStatus.senderPhone}</strong></li>
                <li>Tap <strong>Menu (⋮) / Settings ➔ Linked Devices ➔ Link a Device</strong></li>
                <li>Point your phone camera at this QR code</li>
              </ol>
              <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium pt-1">
                ⏳ Auto-checking every 5 seconds — status will turn green automatically once scanned.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Departments Grid */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Building className="w-4 h-4 text-slate-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Departments & Assigned Department Heads ({departments.length})
            </h3>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {departments.map((dept) => (
            <div
              key={dept.name}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col justify-between transition"
            >
              <div>
                <div className="flex items-start justify-between">
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">{dept.name}</h4>
                  {dept.code && (
                    <span className="text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-1.5 py-0.5 rounded-md font-mono">
                      {dept.code}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">{dept.category || 'Operations'}</div>

                {/* Supervisor badges */}
                <div className="mt-3">
                  <span className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 block mb-1">
                    Department Heads:
                  </span>
                  {dept.supervisors && dept.supervisors.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {dept.supervisors.map((s, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-md font-medium"
                        >
                          {s.name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-amber-600 dark:text-amber-400 italic">No Department Head assigned</span>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-2.5 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-[11px]">
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Active</span>
                <button
                  onClick={() => handleOpenEditModal(dept)}
                  className="flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline font-bold"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Department Heads
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add / Edit Department Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingDeptId ? 'Edit Department & Department Heads' : 'Add New Department'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitDepartment} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Department Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mixing Line 3"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  className="w-full text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Code</label>
                  <input
                    type="text"
                    placeholder="e.g. MIX-3"
                    value={deptCode}
                    onChange={(e) => setDeptCode(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                  <select
                    value={deptCategory}
                    onChange={(e) => setDeptCategory(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="Operations">Operations</option>
                    <option value="Production Line">Production Line</option>
                    <option value="Stores">Stores</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Quality">Quality</option>
                    <option value="Shift Production">Shift Production</option>
                    <option value="Administration">Administration</option>
                  </select>
                </div>
              </div>

              {/* Dynamic Supervisors Inputs: 1, 2, or 3+ */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Department Heads (1, 2, or 3+)
                  </label>
                  <button
                    type="button"
                    onClick={handleAddSupervisorField}
                    className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Another
                  </button>
                </div>

                <div className="space-y-2">
                  {supervisors.map((sup, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder={`Department Head ${idx + 1} Name (e.g. Mr. Kamal)`}
                        value={sup}
                        onChange={(e) => handleSupervisorChange(idx, e.target.value)}
                        className="flex-1 text-xs p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
                      />
                      {supervisors.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSupervisorField(idx)}
                          className="p-2 text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-xl transition shadow"
                >
                  {loading ? 'Saving...' : 'Save Department & Dept. Heads'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
