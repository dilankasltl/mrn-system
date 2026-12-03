'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Building2,
  Lock,
  UserCheck,
  Warehouse,
  Search,
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle,
  Loader2,
  Sun,
  Moon,
  ArrowRight,
  Users,
  ChevronDown,
  X,
} from 'lucide-react';
import { normalizeSupervisorKey, formatSupervisorName } from '@/lib/supervisorUtils';

export const SUPERVISORS_DATA = [
  { username: 'dilanka', name: 'Mr. Dilanka', department: 'Engineering', defaultPass: 'Dilanka@123' },
  { username: 'manoj', name: 'Mr. Manoj', department: 'Engineering', defaultPass: 'Manoj@123' },
  { username: 'thiwanka', name: 'Mr. Thiwanka', department: 'Engineering', defaultPass: 'Thiwanka@123' },
  { username: 'subash', name: 'Mr. Subash', department: 'Engineering', defaultPass: 'Subash@123' },
  { username: 'vidura', name: 'Mr. Vidura', department: 'Finance & Accounting', defaultPass: 'Vidura@123' },
  { username: 'pavithra', name: 'Mrs. Pavithra', department: 'Finance & Accounting', defaultPass: 'Pavithra@123' },
  { username: 'rohitha', name: 'Mr. Rohitha', department: 'HRD & Admin', defaultPass: 'Rohitha@123' },
  { username: 'tharidu', name: 'Mr. Tharidu', department: 'IT', defaultPass: 'Tharidu@123' },
  { username: 'wickrama', name: 'Mr. Wickrama', department: 'Quality Assurance', defaultPass: 'Wickrama@123' },
  { username: 'dulan', name: 'Mr. Dulan', department: 'Quality Assurance', defaultPass: 'Dulan@123' },
  { username: 'ravimal', name: 'Mr. Ravimal', department: 'Production', defaultPass: 'Ravimal@123' },
  { username: 'dhammika', name: 'Mr. Dhammika', department: 'Production', defaultPass: 'Dhammika@123' },
  { username: 'avishka', name: 'Mr. Avishka', department: 'Planning', defaultPass: 'Avishka@123' },
  { username: 'hasula', name: 'Mr. Hasula', department: 'Laboratory', defaultPass: 'Hasula@123' },
  { username: 'dimuthu', name: 'Mr. Dimuthu', department: 'Finished Goods Store', defaultPass: 'Dimuthu@123' },
  { username: 'manjula', name: 'Mr. Manjula', department: 'Procurement', defaultPass: 'Manjula@123' },
  { username: 'gayashan', name: 'Mr. Gayashan', department: 'Procurement', defaultPass: 'Gayashan@123' },
  { username: 'gobi', name: 'Mr. Gobi', department: 'Raw Material Store', defaultPass: 'Gobi@123' },
  { username: 'thushara', name: 'Mr. Thushara', department: 'Shift A', defaultPass: 'Thushara@123' },
  { username: 'rusiru', name: 'Mr. Rusiru', department: 'Shift A', defaultPass: 'Rusiru@123' },
  { username: 'rathnayake', name: 'Mr. Rathnayake', department: 'Shift B', defaultPass: 'Rathnayake@123' },
  { username: 'viraj', name: 'Mr. Viraj', department: 'Shift C', defaultPass: 'Viraj@123' },
  { username: 'manju', name: 'Mr. Manju', department: 'EDC', defaultPass: 'Manju@123' },
  { username: 'chathuranga', name: 'Mr. Chathuranga', department: 'Mould', defaultPass: 'Chathuranga@123' },
  { username: 'jinendra', name: 'Mr. Jinendra', department: 'Logistic', defaultPass: 'Jinendra@123' },
  { username: 'nilantha', name: 'Mr. Nilantha', department: 'Logistic', defaultPass: 'Nilantha@123' },
];

export default function LandingPortal({
  departments,
  onSelectDepartment,
  onLoginSuccess,
  onSearchMRN,
  theme,
  onToggleTheme,
  allMrns = [],
}) {
  // Portal navigation tab: Only Department Access OR Office Sign In
  const [activePortalTab, setActivePortalTab] = useState('departments');
  const [deptSearch, setDeptSearch] = useState('');
  const [trackInput, setTrackInput] = useState('');
  const [showTrackSuggestions, setShowTrackSuggestions] = useState(false);

  // Track search suggestions from allMrns
  const trackSuggestions = trackInput.trim().length >= 1
    ? allMrns.filter((m) =>
        m.mrnNo?.toLowerCase().includes(trackInput.trim().toLowerCase()) ||
        m.department?.toLowerCase().includes(trackInput.trim().toLowerCase()) ||
        m.requestedBy?.toLowerCase().includes(trackInput.trim().toLowerCase())
      ).slice(0, 8)
    : [];

  // Selected Office Sign In category
  const [selectedRoleCategory, setSelectedRoleCategory] = useState(null);
  const [supervisorSearch, setSupervisorSearch] = useState('');
  const [selectedSupervisor, setSelectedSupervisor] = useState(null);

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Inline Change Password state (subtle under login form)
  const [showInlineChangePassword, setShowInlineChangePassword] = useState(false);
  const [changeUsername, setChangeUsername] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changeLoading, setChangeLoading] = useState(false);
  const [changeError, setChangeError] = useState('');
  const [changeSuccess, setChangeSuccess] = useState('');

  const passwordInputRef = useRef(null);

  // Filter departments by search
  const filteredDepartments = departments.filter((d) =>
    d.name.toLowerCase().includes(deptSearch.toLowerCase()) ||
    (d.category && d.category.toLowerCase().includes(deptSearch.toLowerCase()))
  );

  // Build supervisor list from departments data (each unique supervisor person shown once with all their departments)
  const uniqueSupervisors = useMemo(() => {
    const map = new Map();
    departments.forEach((dept) => {
      (dept.supervisors || []).forEach((sup) => {
        const displayName = formatSupervisorName(sup.name);
        const personKey = normalizeSupervisorKey(displayName);
        if (!personKey) return;

        const match =
          SUPERVISORS_DATA.find((sd) => normalizeSupervisorKey(sd.name) === personKey && sd.department === dept.name) ||
          SUPERVISORS_DATA.find((sd) => normalizeSupervisorKey(sd.name) === personKey);

        const firstWord = personKey.split(/\s+/)[0];
        const username = match?.username || firstWord.toLowerCase();
        const capitalized = firstWord ? firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase() : '';
        const defaultPass = match?.defaultPass || `${capitalized}@123`;

        if (!map.has(personKey)) {
          map.set(personKey, {
            name: match?.name || displayName,
            username,
            defaultPass,
            departments: [dept.name],
          });
        } else {
          const entry = map.get(personKey);
          if (!entry.departments.includes(dept.name)) {
            entry.departments.push(dept.name);
          }
        }
      });
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [departments]);

  // Filter supervisors by search (name or any of their departments)
  const filteredSupervisors = uniqueSupervisors.filter((s) =>
    s.name.toLowerCase().includes(supervisorSearch.toLowerCase()) ||
    s.departments.some((d) => d.toLowerCase().includes(supervisorSearch.toLowerCase()))
  );

  const handleTrackSubmit = (e) => {
    e.preventDefault();
    if (trackInput.trim()) {
      setShowTrackSuggestions(false);
      onSearchMRN(trackInput.trim());
    }
  };

  // Handle clicking on one of the 4 Office Sign In categories
  const handleSelectRoleCategory = (category) => {
    setSelectedRoleCategory(category);
    setLoginError('');

    if (category === 'supervisors') {
      if (selectedSupervisor) {
        setUsername(selectedSupervisor.username);
        setChangeUsername(selectedSupervisor.username);
      } else {
        setUsername('');
      }
    } else if (category === 'niranjan') {
      setSelectedSupervisor(null);
      setUsername('niranjan');
      setChangeUsername('niranjan');
      setPassword('');
      passwordInputRef.current?.focus();
    } else if (category === 'vinod') {
      setSelectedSupervisor(null);
      setUsername('vinod');
      setChangeUsername('vinod');
      setPassword('');
      passwordInputRef.current?.focus();
    } else if (category === 'stores') {
      setSelectedSupervisor(null);
      setUsername('stores');
      setChangeUsername('stores');
      setPassword('');
      passwordInputRef.current?.focus();
    }
  };

  // Handle picking a supervisor from the list
  const handleSelectSupervisor = (sup) => {
    setSelectedSupervisor(sup);
    setUsername(sup.username);
    setChangeUsername(sup.username);
    setPassword('');
    setLoginError('');
    passwordInputRef.current?.focus();
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');

    if (!username.trim() || !password.trim()) {
      setLoginError('Please enter both username and password.');
      return;
    }

    setLoginLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          password: password.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Invalid credentials');
      }

      const loggedUser = {
        id: data.user.id,
        name: data.user.name,
        username: data.user.username,
        role: data.user.role,
        department: data.user.department,
        isAuthenticated: true,
      };

      localStorage.setItem('sundaram_mrn_user', JSON.stringify(loggedUser));
      onLoginSuccess(loggedUser);
    } catch (err) {
      setLoginError(err.message || 'Login failed. Please check credentials.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    setChangeError('');
    setChangeSuccess('');

    const targetUser = changeUsername.trim() || username.trim();
    if (!targetUser || !currentPassword.trim() || !newPassword.trim()) {
      setChangeError('Please fill in all password fields.');
      return;
    }

    if (newPassword.length < 4) {
      setChangeError('New password must be at least 4 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setChangeError('New passwords do not match.');
      return;
    }

    setChangeLoading(true);

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: targetUser,
          currentPassword: currentPassword.trim(),
          newPassword: newPassword.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update password');
      }

      setChangeSuccess('Password updated successfully! You can now log in.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setShowInlineChangePassword(false);
        setChangeSuccess('');
      }, 2000);
    } catch (err) {
      setChangeError(err.message || 'Error updating password');
    } finally {
      setChangeLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between relative overflow-hidden transition-colors duration-200">
      {/* Background radial glow */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-sky-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header */}
      <header className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between border-b border-slate-800 z-10">
        <div className="flex items-center gap-3">
          <div className="bg-white px-3 py-1.5 rounded-2xl shadow-md border border-slate-700 flex items-center justify-center">
            <img src="/logo.png" alt="TVS SUN-TWS" className="h-8 sm:h-9 w-auto object-contain" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-black tracking-tight text-white leading-tight">
              Sundaram Lanka Tyres LTD.
            </h1>
            <p className="text-xs text-sky-400 font-medium tracking-wide">
              Material Request Note (MRN) Portal
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Quick Track Input - Always accessible across all devices */}
          <form onSubmit={handleTrackSubmit} className="flex items-center">
            <div className="relative">
              <input
                type="text"
                placeholder="Track any MRN #..."
                value={trackInput}
                onChange={(e) => { setTrackInput(e.target.value); setShowTrackSuggestions(true); }}
                onFocus={() => setShowTrackSuggestions(true)}
                onBlur={() => setTimeout(() => setShowTrackSuggestions(false), 200)}
                className="w-36 sm:w-48 lg:w-64 text-xs bg-slate-800/80 text-slate-200 placeholder-slate-400 pl-8 pr-3 py-2 rounded-xl border border-slate-700 focus:outline-none focus:border-sky-500 transition"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
              {/* Autocomplete Dropdown */}
              {showTrackSuggestions && trackSuggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden">
                  {trackSuggestions.map((m) => (
                    <button
                      key={m._id}
                      type="button"
                      onMouseDown={() => { setTrackInput(m.mrnNo); setShowTrackSuggestions(false); onSearchMRN(m.mrnNo); }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-700 transition flex items-center justify-between gap-2 border-b border-slate-700/50 last:border-0"
                    >
                      <div>
                        <span className="text-xs font-bold text-sky-400 font-mono">{m.mrnNo}</span>
                        <span className="text-[10px] text-slate-400 ml-2">{m.department}</span>
                      </div>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded font-semibold ${
                        m.status === 'ISSUED' ? 'bg-emerald-900/60 text-emerald-300' :
                        m.status === 'PENDING_SUPERVISOR' ? 'bg-amber-900/60 text-amber-300' :
                        m.status === 'APPROVED' ? 'bg-blue-900/60 text-blue-300' :
                        'bg-slate-700 text-slate-300'
                      }`}>{m.status?.replace(/_/g, ' ')}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="submit"
              className="ml-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-xs font-semibold rounded-xl border border-slate-700 text-slate-200 transition"
            >
              Track
            </button>
          </form>

          {/* Theme toggle */}
          <button
            onClick={onToggleTheme}
            className="p-2 text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition"
            title="Toggle Light / Dark Mode"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-sky-300" />
            )}
          </button>
        </div>
      </header>

      {/* Main Entrance Content */}
      <main className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-10 z-10 flex-1 flex flex-col justify-center">
        {/* Title & Introduction with Logo */}
        <div className="text-center mb-6">
          <div className="inline-block bg-white p-3 rounded-2xl shadow-xl mb-3 border border-slate-700">
            <img src="/logo.png" alt="TVS SUN-TWS" className="h-12 sm:h-14 w-auto object-contain" />
          </div>
          <div>
            <span className="px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-sky-500/10 text-sky-400 border border-sky-500/20 inline-block mb-2">
              Plant Requisition & Authorization Gateway
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Sundaram Lanka Tyres LTD. - MRN System
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-xl mx-auto mt-1.5">
            Departments can raise material notes without a password. Authorized Department Heads, Mr. Niranjan, Mr. Vinod, and Stores sign in below.
          </p>
        </div>

        {/* Prominent Track Any MRN Box */}
        <div className="max-w-xl mx-auto w-full mb-6">
          <form onSubmit={handleTrackSubmit} className="relative flex items-center shadow-2xl rounded-2xl border border-slate-700 bg-slate-900/90 backdrop-blur-md p-1.5 focus-within:border-sky-500 transition">
            <Search className="w-4 h-4 text-sky-400 ml-3 pointer-events-none" />
            <input
              type="text"
              placeholder="Track any MRN # to check status (e.g. IT20261103001)..."
              value={trackInput}
              onChange={(e) => { setTrackInput(e.target.value); setShowTrackSuggestions(true); }}
              onFocus={() => setShowTrackSuggestions(true)}
              onBlur={() => setTimeout(() => setShowTrackSuggestions(false), 200)}
              className="flex-1 bg-transparent text-xs text-white placeholder-slate-400 px-3 py-2 focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-xl transition shadow-sm active:scale-95"
            >
              Track Status
            </button>
            {/* Autocomplete Suggestions */}
            {showTrackSuggestions && trackSuggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl z-50 overflow-hidden divide-y divide-slate-800">
                {trackSuggestions.map((m) => (
                  <button
                    key={m._id}
                    type="button"
                    onMouseDown={() => { setTrackInput(m.mrnNo); setShowTrackSuggestions(false); onSearchMRN(m.mrnNo); }}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-800 transition flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-bold text-sky-400 font-mono">{m.mrnNo}</span>
                      <span className="text-[11px] text-slate-400 ml-2">{m.department} ({m.requestedBy})</span>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                      m.status === 'ISSUED' ? 'bg-emerald-900/60 text-emerald-300' :
                      m.status === 'PENDING_SUPERVISOR' ? 'bg-amber-900/60 text-amber-300' :
                      m.status === 'APPROVED' ? 'bg-blue-900/60 text-blue-300' :
                      'bg-slate-800 text-slate-300'
                    }`}>{m.status?.replace(/_/g, ' ')}</span>
                  </button>
                ))}
              </div>
            )}
          </form>
        </div>

        {/* Portal Mode Tabs */}
        <div className="flex bg-slate-800/80 p-1.5 rounded-2xl max-w-md mx-auto w-full mb-6 border border-slate-700 shadow-xl">
          <button
            type="button"
            onClick={() => setActivePortalTab('departments')}
            className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 ${
              activePortalTab === 'departments'
                ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Building2 className="w-4 h-4" />
            Department Requisitions
          </button>

          <button
            type="button"
            onClick={() => setActivePortalTab('login')}
            className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 ${
              activePortalTab === 'login'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Lock className="w-4 h-4" />
            Office Sign In
          </button>
        </div>

        {/* TAB 1: DEPARTMENT ACCESS (No Login Required) */}
        {activePortalTab === 'departments' && (
          <div className="bg-slate-800/60 backdrop-blur-md rounded-3xl p-6 sm:p-8 border border-slate-700/80 shadow-2xl animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-700 gap-3 mb-6">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-sky-400" />
                  Select Your Department
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Choose your department below to create new MRNs or track your department requests.
                </p>
              </div>

              {/* Department Search Filter */}
              <div className="relative w-full sm:w-64">
                <input
                  type="text"
                  placeholder="Search department..."
                  value={deptSearch}
                  onChange={(e) => setDeptSearch(e.target.value)}
                  className="w-full text-xs bg-slate-900/90 text-slate-200 placeholder-slate-400 pl-8 pr-3 py-2 rounded-xl border border-slate-700 focus:outline-none focus:border-sky-500"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
              </div>
            </div>

            {/* Department Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {filteredDepartments.map((dept) => (
                <button
                  key={dept.name}
                  onClick={() => onSelectDepartment(dept.name)}
                  className="p-3 bg-slate-900/80 hover:bg-slate-900 border border-slate-700 hover:border-sky-500 rounded-2xl text-left transition group flex flex-col justify-between active:scale-[0.98]"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-200 group-hover:text-sky-300 transition line-clamp-1">
                      {dept.name}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{dept.category || 'Operations'}</div>
                    {dept.supervisors && dept.supervisors.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {dept.supervisors.map((s, i) => (
                          <span key={i} className="text-[9px] bg-amber-900/40 text-amber-300 border border-amber-700/40 px-1.5 py-0.5 rounded font-semibold">
                            {s.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-sky-400 font-semibold opacity-0 group-hover:opacity-100 transition">
                    <span>Enter Portal</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: OFFICE SIGN IN */}
        {activePortalTab === 'login' && (
          <div className="bg-slate-800/60 backdrop-blur-md rounded-3xl p-6 sm:p-8 border border-slate-700/80 shadow-2xl max-w-xl mx-auto w-full animate-in fade-in duration-200">
            <div className="text-center mb-6">
              <h3 className="text-lg font-bold text-white flex items-center justify-center gap-2">
                <Lock className="w-5 h-5 text-emerald-400" />
                Office Sign In
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Select your role below: Department Heads, Mr. Niranjan, Mr. Vinod, or Stores.
              </p>
            </div>

            {/* 4 Official Roles */}
            <div className="mb-5">
              <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 text-center">
                Select Sign In Role
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSelectRoleCategory('supervisors')}
                  className={`p-3 rounded-2xl border text-xs text-center transition flex flex-col items-center justify-center gap-1.5 ${
                    selectedRoleCategory === 'supervisors'
                      ? 'border-amber-500 bg-amber-950/60 text-amber-300 font-bold shadow-md shadow-amber-500/20'
                      : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <Users className="w-5 h-5 text-amber-400" />
                  <span className="block truncate font-semibold">Department Heads</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectRoleCategory('niranjan')}
                  className={`p-3 rounded-2xl border text-xs text-center transition flex flex-col items-center justify-center gap-1.5 ${
                    selectedRoleCategory === 'niranjan'
                      ? 'border-blue-500 bg-blue-950/60 text-blue-300 font-bold shadow-md shadow-blue-500/20'
                      : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <UserCheck className="w-5 h-5 text-blue-400" />
                  <span className="block truncate font-semibold">Mr. Niranjan</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectRoleCategory('vinod')}
                  className={`p-3 rounded-2xl border text-xs text-center transition flex flex-col items-center justify-center gap-1.5 ${
                    selectedRoleCategory === 'vinod'
                      ? 'border-purple-500 bg-purple-950/60 text-purple-300 font-bold shadow-md shadow-purple-500/20'
                      : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <UserCheck className="w-5 h-5 text-purple-400" />
                  <span className="block truncate font-semibold">Mr. Vinod</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectRoleCategory('stores')}
                  className={`p-3 rounded-2xl border text-xs text-center transition flex flex-col items-center justify-center gap-1.5 ${
                    selectedRoleCategory === 'stores'
                      ? 'border-emerald-500 bg-emerald-950/60 text-emerald-300 font-bold shadow-md shadow-emerald-500/20'
                      : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <Warehouse className="w-5 h-5 text-emerald-400" />
                  <span className="block truncate font-semibold">Stores</span>
                </button>
              </div>
            </div>

            {/* SUPERVISORS LIST VIEW */}
            {selectedRoleCategory === 'supervisors' && (
              <div className="mb-5 p-3.5 bg-slate-900/90 rounded-2xl border border-amber-500/40 animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-800">
                  <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    Select Your Department Head Account
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {filteredSupervisors.length} department heads
                  </span>
                </div>

                <div className="relative mb-2.5">
                  <input
                    type="text"
                    placeholder="Filter by department head name or department..."
                    value={supervisorSearch}
                    onChange={(e) => setSupervisorSearch(e.target.value)}
                    className="w-full text-xs bg-slate-800/90 text-slate-200 placeholder-slate-400 pl-8 pr-3 py-1.5 rounded-xl border border-slate-700 focus:outline-none focus:border-amber-500"
                  />
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
                </div>

                <div className="max-h-64 overflow-y-auto pr-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {filteredSupervisors.map((s) => {
                      const isSelected = selectedSupervisor?.username === s.username;
                      return (
                        <button
                          key={`${s.username}-${s.name}`}
                          type="button"
                          onClick={() => handleSelectSupervisor(s)}
                          className={`p-2.5 rounded-xl border text-left transition flex items-center justify-between text-xs ${
                            isSelected
                              ? 'border-amber-500 bg-amber-950/60 text-amber-200 font-bold shadow-sm'
                              : 'border-slate-800 bg-slate-800/50 hover:bg-slate-800 text-slate-300 hover:text-white'
                          }`}
                        >
                          <div className="truncate pr-1">
                            <div className="font-semibold text-slate-100">{s.name}</div>
                            <div className="text-[10px] text-amber-400/80 truncate">
                              {s.departments.join(', ')}
                            </div>
                          </div>
                          {isSelected && <CheckCircle className="w-4 h-4 text-amber-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  {filteredSupervisors.length === 0 && (
                    <div className="text-center text-xs text-slate-500 py-4">No department heads found.</div>
                  )}
                </div>

                {selectedSupervisor && (
                  <div className="mt-2.5 pt-2 border-t border-slate-800 text-[11px] text-amber-300/90 flex items-center justify-between">
                    <span>
                      Selected: <strong>{selectedSupervisor.name}</strong> ({selectedSupervisor.departments?.join(', ') || selectedSupervisor.department})
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Default (if unchanged): {selectedSupervisor.defaultPass}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Hint Badge for Niranjan, Vinod, Stores */}
            {selectedRoleCategory === 'niranjan' && (
              <div className="mb-4 p-2.5 bg-blue-950/40 border border-blue-800/60 rounded-xl text-xs text-blue-300 flex items-center justify-between">
                <span>Signing in as <strong>Mr. Niranjan</strong></span>
                <span className="text-[10px] text-slate-400">Default (if unchanged): Niranjan@123</span>
              </div>
            )}
            {selectedRoleCategory === 'vinod' && (
              <div className="mb-4 p-2.5 bg-purple-950/40 border border-purple-800/60 rounded-xl text-xs text-purple-300 flex items-center justify-between">
                <span>Signing in as <strong>Mr. Vinod</strong></span>
                <span className="text-[10px] text-slate-400">Default (if unchanged): Vinod@123</span>
              </div>
            )}
            {selectedRoleCategory === 'stores' && (
              <div className="mb-4 p-2.5 bg-emerald-950/40 border border-emerald-800/60 rounded-xl text-xs text-emerald-300 flex items-center justify-between">
                <span>Signing in as <strong>Stores Department</strong></span>
                <span className="text-[10px] text-slate-400">Default (if unchanged): Stores@123</span>
              </div>
            )}

            {loginError && (
              <div className="mb-4 p-3 bg-red-950/40 border border-red-800 text-red-300 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{loginError}</span>
              </div>
            )}

            {/* Main Sign In Form */}
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Username
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. dilanka, niranjan, vinod, stores"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setChangeUsername(e.target.value);
                  }}
                  className="w-full text-xs px-3.5 py-2.5 bg-slate-900/90 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-300">
                    Password
                  </label>
                  <span className="text-[10px] text-slate-400">
                    Default format: Name@123
                  </span>
                </div>
                <div className="relative">
                  <input
                    ref={passwordInputRef}
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Enter password (e.g. ABC@123)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 pr-10 bg-slate-900/90 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/20 transition flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
              >
                {loginLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Signing In...
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    Sign In
                  </>
                )}
              </button>
            </form>

            {/* SUBTLE INLINE CHANGE PASSWORD BUTTON */}
            <div className="mt-4 pt-3 border-t border-slate-800 text-center">
              <button
                type="button"
                onClick={() => {
                  setShowInlineChangePassword(!showInlineChangePassword);
                  setChangeError('');
                  setChangeSuccess('');
                  if (username) setChangeUsername(username);
                }}
                className="text-xs text-sky-400 hover:text-sky-300 hover:underline inline-flex items-center gap-1.5 transition font-medium"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{showInlineChangePassword ? 'Close Change Password' : 'Change Password?'}</span>
              </button>
            </div>

            {/* COLLAPSIBLE INLINE CHANGE PASSWORD PANEL */}
            {showInlineChangePassword && (
              <div className="mt-3 p-4 bg-slate-900/90 rounded-2xl border border-slate-700/80 animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-800">
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-sky-400" />
                    Change Security Password
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowInlineChangePassword(false)}
                    className="text-slate-400 hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {changeError && (
                  <div className="mb-3 p-2 bg-red-950/40 border border-red-800 text-red-300 text-[11px] rounded-xl flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-500" />
                    <span>{changeError}</span>
                  </div>
                )}

                {changeSuccess && (
                  <div className="mb-3 p-2 bg-emerald-950/40 border border-emerald-800 text-emerald-300 text-[11px] rounded-xl flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    <span>{changeSuccess}</span>
                  </div>
                )}

                <form onSubmit={handleChangePasswordSubmit} className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-0.5">
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Username to update"
                      value={changeUsername}
                      onChange={(e) => setChangeUsername(e.target.value)}
                      className="w-full text-xs px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-0.5">
                      Current Password
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="Enter current password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full text-xs px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-0.5">
                        New Password
                      </label>
                      <input
                        type="password"
                        required
                        placeholder="Min 4 chars"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full text-xs px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-0.5">
                        Confirm New
                      </label>
                      <input
                        type="password"
                        required
                        placeholder="Repeat new"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full text-xs px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={changeLoading}
                    className="w-full py-2 px-3 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs rounded-xl shadow transition flex items-center justify-center gap-1.5 disabled:opacity-50 mt-1"
                  >
                    {changeLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Updating...
                      </>
                    ) : (
                      'Save New Password'
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-4 border-t border-slate-800 text-center text-xs text-slate-500 z-10">
        © Sundaram Lanka Tyres LTD. All rights reserved. Real-time Material Requisition Workflow.
      </footer>
    </div>
  );
}
