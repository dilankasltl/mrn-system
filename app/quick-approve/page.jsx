'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  XCircle,
  Loader2,
  AlertTriangle,
  ExternalLink,
  Package,
  Building2,
  User,
  Calendar,
  ShieldCheck,
} from 'lucide-react';

function QuickApproveContent() {
  const searchParams = useSearchParams();
  const mrnNo = searchParams.get('mrn') || '';
  const role = searchParams.get('role') || '';
  const token = searchParams.get('token') || '';

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [mrn, setMrn] = useState(null);
  const [approverName, setApproverName] = useState('');
  const [comments, setComments] = useState('');
  const [resultMsg, setResultMsg] = useState('');
  const [resultType, setResultType] = useState(''); // 'approved' | 'rejected' | 'already'

  useEffect(() => {
    if (!mrnNo || !role || !token) {
      setError('Invalid approval link. Missing required parameters.');
      setLoading(false);
      return;
    }

    fetch(
      `/api/mrn/quick-approve?mrn=${encodeURIComponent(mrnNo)}&role=${encodeURIComponent(role)}&token=${encodeURIComponent(token)}`
    )
      .then((res) => res.json())
      .then((data) => {
        if (!data.success) {
          throw new Error(data.error || 'Could not load MRN.');
        }
        setMrn(data.mrn);
        setApproverName(data.approverName);

        if (role === 'supervisor' && data.mrn?.supervisorApproval?.approved) {
          setResultType('already');
          setResultMsg(`Already approved by ${data.mrn.supervisorApproval.approvedBy || 'Department Head'}.`);
        } else if ((role === 'niranjan' || role === 'niranjan_dhammika') && data.mrn?.niranjanApproval?.approved) {
          setResultType('already');
          setResultMsg(`Already approved by ${data.mrn.niranjanApproval.approvedBy || 'Mr. Niranjan'}.`);
        } else if (role === 'vinod' && data.mrn?.vinodApproval?.approved) {
          setResultType('already');
          setResultMsg(`Already approved by Mr. Vinod.`);
        } else if (data.mrn?.status === 'REJECTED') {
          setResultType('rejected');
          setResultMsg('This MRN was rejected.');
        }
      })
      .catch((err) => {
        setError(err.message || 'Failed to verify approval link.');
      })
      .finally(() => setLoading(false));
  }, [mrnNo, role, token]);

  const handleAction = async (action) => {
    if (action === 'reject' && !confirm(`Are you sure you want to REJECT MRN ${mrnNo}?`)) {
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/mrn/quick-approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mrnNo,
          role,
          token,
          action,
          comments,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Action failed.');
      }
      setMrn(data.mrn);
      setResultType(action === 'reject' ? 'rejected' : data.alreadyApproved ? 'already' : 'approved');
      setResultMsg(data.message);
    } catch (err) {
      setError(err.message || 'Failed to submit approval.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-4">
        <Loader2 className="w-8 h-8 animate-spin text-sky-400 mb-3" />
        <p className="text-sm text-slate-300 font-medium">Verifying secure approval link...</p>
      </div>
    );
  }

  if (error && !mrn) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-red-800/70 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-red-950/70 text-red-400 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h1 className="text-lg font-bold text-white">Invalid Approval Link</h1>
          <p className="text-xs text-slate-400">{error}</p>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition"
          >
            Open MRN Portal <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    );
  }

  const isDone = resultType === 'approved' || resultType === 'already' || resultType === 'rejected';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-6 px-4 flex items-center justify-center">
      <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-sky-700 to-blue-800 p-5 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-sky-200">
              Sundaram Lanka Tyres LTD.
            </p>
            <h1 className="text-lg font-black text-white mt-0.5">Quick MRN Approval</h1>
          </div>
          <span className="px-3 py-1 bg-white/15 backdrop-blur rounded-xl text-xs font-mono font-bold text-white">
            {mrn?.mrnNo}
          </span>
        </div>

        <div className="p-5 space-y-4">
          {/* Approver Identity Badge */}
          <div className="flex items-center justify-between bg-slate-800/70 border border-slate-700/80 px-4 py-2.5 rounded-2xl text-xs">
            <span className="text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Approving As:
            </span>
            <span className="font-bold text-white">{approverName}</span>
          </div>

          {/* MRN Metadata */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="bg-slate-800/50 p-3 rounded-2xl border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
                <Building2 className="w-3 h-3" /> Department
              </span>
              <p className="font-bold text-white mt-0.5">{mrn?.department}</p>
            </div>
            <div className="bg-slate-800/50 p-3 rounded-2xl border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
                <User className="w-3 h-3" /> Requested By
              </span>
              <p className="font-bold text-white mt-0.5">{mrn?.requestedBy || '-'}</p>
            </div>
            <div className="bg-slate-800/50 p-3 rounded-2xl border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Department Head
              </span>
              <p className="font-bold text-emerald-400 mt-0.5">
                {mrn?.supervisorApproval?.approved
                  ? mrn.supervisorApproval.approvedBy || 'Approved'
                  : 'Pending Approval'}
              </p>
            </div>
            <div className="bg-slate-800/50 p-3 rounded-2xl border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Date
              </span>
              <p className="font-bold text-slate-200 mt-0.5">
                {mrn?.date ? new Date(mrn.date).toLocaleDateString('en-GB') : '-'}
              </p>
            </div>
          </div>

          {/* Requested Items */}
          <div className="bg-slate-800/40 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-800/80 border-b border-slate-700/70 flex items-center justify-between text-xs font-bold text-slate-200">
              <span className="flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-sky-400" /> Requested Items ({mrn?.items?.length || 0})
              </span>
            </div>
            <div className="divide-y divide-slate-800 max-h-60 overflow-y-auto">
              {(mrn?.items || []).map((it, idx) => (
                <div key={idx} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">
                      {idx + 1}. {it.description}
                    </p>
                    {it.itemCode && (
                      <p className="text-[10px] font-mono text-sky-400 mt-0.5">{it.itemCode}</p>
                    )}
                  </div>
                  <span className="shrink-0 px-2.5 py-1 bg-sky-950/70 border border-sky-800/70 text-sky-300 font-bold rounded-lg text-[11px]">
                    {it.requestQty} {it.unit || 'NOS'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-950/50 border border-red-800 rounded-2xl text-xs text-red-300">
              ⚠️ {error}
            </div>
          )}

          {/* Result Banner OR Action Buttons */}
          {isDone ? (
            <div
              className={`p-4 rounded-2xl border text-center space-y-2 ${
                resultType === 'rejected'
                  ? 'bg-red-950/40 border-red-800 text-red-200'
                  : 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
              }`}
            >
              <div className="flex items-center justify-center gap-2 font-bold text-sm">
                {resultType === 'rejected' ? (
                  <XCircle className="w-5 h-5 text-red-400" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                )}
                <span>{resultMsg}</span>
              </div>
              <p className="text-[11px] opacity-80">
                Recorded on Sundaram MRN System. You can safely close this window.
              </p>
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <input
                type="text"
                placeholder="Optional remarks / comment..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
              />

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleAction('approve')}
                className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white font-black text-sm rounded-2xl shadow-lg shadow-emerald-600/25 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
                {submitting ? 'Approving...' : `Approve as ${approverName}`}
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleAction('reject')}
                className="w-full py-2.5 px-4 bg-slate-800 hover:bg-red-950/60 hover:text-red-300 border border-slate-700 hover:border-red-800 text-slate-300 font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <XCircle className="w-4 h-4" /> Reject MRN
              </button>
            </div>
          )}

          <div className="pt-2 text-center">
            <a
              href="/"
              className="text-[11px] text-sky-400 hover:underline inline-flex items-center gap-1 font-medium"
            >
              Open Full MRN Portal <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function QuickApprovePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-sky-400" />
        </div>
      }
    >
      <QuickApproveContent />
    </Suspense>
  );
}
