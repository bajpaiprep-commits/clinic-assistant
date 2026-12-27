/* ==========================================================================
   Mediqo — Clinic Front-Desk Administrative Assistant Application Logic
   ========================================================================== */

(function () {
  'use strict';

  const DATA = window.MEDIQO_DATA;
  const STORAGE_KEY = DATA.STORAGE_KEY;
  const COMMERCIAL = DATA.COMMERCIAL;

  /* ------------------------------------------------------------------------
     State & Transient UI Filters
     ------------------------------------------------------------------------ */
  let state = loadState();

  const ui = {
    queueDoctorFilter: 'all',
    queueStatusFilter: 'all',
    queueSearch: '',
    aptDoctorFilter: 'all',
    aptStatusFilter: 'all',
    reminderLogScope: 'branch',
    triage: {
      patientName: '',
      age: 34,
      phone: '',
      complaintId: 'fever',
      duration: '1-3d',
      severity: 5,
      redFlags: {},
      notes: '',
      checkedPrep: {}
    }
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return DATA.createInitialState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.queue) || !Array.isArray(parsed.appointments)) {
        return DATA.createInitialState();
      }
      const fallback = DATA.createInitialState();
      return {
        ...fallback,
        ...parsed,
        roiInputs: { ...fallback.roiInputs, ...(parsed.roiInputs || {}) }
      };
    } catch (_err) {
      return DATA.createInitialState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_err) {
      // Ignore quota errors gracefully
    }
  }

  function getActiveBranch() {
    return DATA.BRANCHES.find((b) => b.id === state.activeBranchId) || DATA.BRANCHES[0];
  }

  function getBranchById(id) {
    return DATA.BRANCHES.find((b) => b.id === id) || DATA.BRANCHES[0];
  }

  function getDoctorsForBranch(branchId) {
    return DATA.DOCTORS.filter((d) => d.branchId === branchId);
  }

  function getDoctorById(doctorId) {
    return DATA.DOCTORS.find((d) => d.id === doctorId) || DATA.DOCTORS[0];
  }

  function getNowTimeString() {
    const now = new Date();
    return now.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).toUpperCase();
  }

  function generateNextToken(branchId) {
    const branch = getBranchById(branchId);
    const nums = state.queue
      .filter((item) => item.branchId === branchId)
      .map((item) => {
        const match = String(item.token).match(/(\d+)$/);
        return match ? parseInt(match[1], 10) : 0;
      });
    const base = branchId === 'indiranagar' ? 100 : branchId === 'koramangala' ? 200 : 300;
    const maxNum = nums.length ? Math.max(...nums) : base;
    return `${branch.prefix}-${maxNum + 1}`;
  }

  function formatMoney(amountInr, currency) {
    const activeCurr = currency || state.currency;
    if (activeCurr === 'USD') {
      const usd = amountInr / COMMERCIAL.usdRate;
      return '$' + Math.round(usd).toLocaleString('en-US');
    }
    return '₹' + Math.round(amountInr).toLocaleString('en-IN');
  }

  function formatMoneyCompact(amountInr, currency) {
    const activeCurr = currency || state.currency;
    if (activeCurr === 'USD') {
      const usd = amountInr / COMMERCIAL.usdRate;
      if (usd >= 1000) return '$' + (usd / 1000).toFixed(1) + 'k';
      return '$' + Math.round(usd).toLocaleString('en-US');
    }
    if (amountInr >= 10000000) return '₹' + (amountInr / 10000000).toFixed(2) + ' Cr';
    if (amountInr >= 100000) return '₹' + (amountInr / 100000).toFixed(2) + ' L';
    if (amountInr >= 1000) return '₹' + (amountInr / 1000).toFixed(1) + 'k';
    return '₹' + Math.round(amountInr).toLocaleString('en-IN');
  }

  function formatStatusLabel(status) {
    const map = {
      scheduled: 'Expected',
      waiting: 'Waiting',
      in_consultation: 'In Visit',
      completed: 'Completed',
      no_show: 'No-Show',
      open: 'Open',
      booked: 'Booked',
      confirmed: 'Confirmed',
      cancelled: 'Cancelled'
    };
    return map[status] || status;
  }

  function formatTierLabel(tier) {
    if (tier === 'urgent') return 'Urgent';
    if (tier === 'priority') return 'Priority';
    return 'Routine';
  }

  function renderTemplate(template, vars) {
    return String(template || '')
      .replace(/\{patient_name\}/g, vars.patient_name || 'Patient')
      .replace(/\{clinic_name\}/g, vars.clinic_name || 'Mediqo Clinic')
      .replace(/\{doctor_name\}/g, vars.doctor_name || 'Duty Doctor')
      .replace(/\{slot_time\}/g, vars.slot_time || 'today')
      .replace(/\{token\}/g, vars.token || 'T-101');
  }

  function showToast(message, variant, actionLabel, onAction) {
    const region = document.getElementById('toast-region');
    if (!region) return;
    const toast = document.createElement('div');
    toast.className = 'toast' + (variant ? ' is-' + variant : '');
    const msgSpan = document.createElement('span');
    msgSpan.textContent = message;
    toast.appendChild(msgSpan);

    if (actionLabel && typeof onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action';
      btn.textContent = actionLabel;
      btn.addEventListener('click', () => {
        onAction();
        toast.remove();
      });
      toast.appendChild(btn);
    }

    region.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, actionLabel ? 5500 : 3800);
  }

  /* ------------------------------------------------------------------------
     Modal Controller
     ------------------------------------------------------------------------ */
  let lastFocusedEl = null;

  function openModal({ title, subtitle, html, onMount }) {
    lastFocusedEl = document.activeElement;
    document.getElementById('modal-title').textContent = title;
    const subEl = document.getElementById('modal-subtitle');
    subEl.textContent = subtitle || '';
    subEl.style.display = subtitle ? 'block' : 'none';
    const bodyEl = document.getElementById('modal-body');
    bodyEl.innerHTML = html;
    const overlay = document.getElementById('modal-overlay');
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';

    if (typeof onMount === 'function') {
      onMount(bodyEl);
    }

    const firstInput = bodyEl.querySelector('input, select, textarea, button');
    if (firstInput) firstInput.focus();
  }

  function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    overlay.hidden = true;
    document.body.style.overflow = '';
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
  }

  /* ------------------------------------------------------------------------
     Chrome Updates (Branch Switcher, Badges, Date, Pilot Pill)
     ------------------------------------------------------------------------ */
  function initBranchSelect() {
    const select = document.getElementById('branch-select');
    select.innerHTML = DATA.BRANCHES
      .map((b) => `<option value="${esc(b.id)}">${esc(b.name)}</option>`)
      .join('');
    select.value = state.activeBranchId;
    select.addEventListener('change', (e) => {
      state.activeBranchId = e.target.value;
      ui.queueDoctorFilter = 'all';
      ui.aptDoctorFilter = 'all';
      saveState();
      renderApp();
      showToast(`Switched to ${getActiveBranch().name}`, 'success');
    });
  }

  function updateChrome() {
    const branch = getActiveBranch();
    const select = document.getElementById('branch-select');
    if (select) select.value = branch.id;

    const codeEl = document.getElementById('active-branch-code');
    if (codeEl) codeEl.textContent = branch.code;

    // Active nav item & aria-current
    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      const isActive = btn.dataset.view === state.activeView;
      btn.classList.toggle('active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    // Queue badge: waiting + in_consultation + expected for active branch
    const branchQueueActive = state.queue.filter(
      (q) => q.branchId === branch.id && ['scheduled', 'waiting', 'in_consultation'].includes(q.status)
    ).length;
    document.getElementById('nav-queue-count').textContent = String(branchQueueActive);

    const enabledRulesCount = state.reminderRules.filter((r) => r.enabled).length;
    document.getElementById('nav-reminder-count').textContent = `${enabledRulesCount}/4`;

    // Pilot pill & sidebar summary
    const pilotBtn = document.getElementById('topbar-pilot-btn');
    const pilotLabel = document.getElementById('topbar-pilot-label');
    const sbTitle = document.getElementById('sidebar-plan-title');
    const sbMeta = document.getElementById('sidebar-plan-meta');

    if (state.pilotRequest) {
      pilotBtn.classList.add('active-pilot');
      pilotLabel.textContent = `Pilot Scheduled · ${state.pilotRequest.clinicName}`;
      sbTitle.textContent = 'Pilot Scheduled';
      sbMeta.textContent = state.pilotRequest.clinicName;
    } else {
      pilotBtn.classList.remove('active-pilot');
      pilotLabel.textContent = `Pilot · ${formatMoney(COMMERCIAL.pilotPriceInr)}`;
      sbTitle.textContent = 'Clinic Pilot';
      sbMeta.textContent = `${formatMoney(COMMERCIAL.pilotPriceInr)} / 4 weeks`;
    }

    const dateEl = document.getElementById('current-date-label');
    if (dateEl) {
      dateEl.textContent = new Date().toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    }
  }

  /* ------------------------------------------------------------------------
     Navigation & Routing
     ------------------------------------------------------------------------ */
  function navigate(view) {
    const valid = ['queue', 'triage', 'appointments', 'reminders', 'pricing'];
    if (!valid.includes(view)) view = 'queue';
    state.activeView = view;
    saveState();
    if (window.location.hash !== '#' + view) {
      history.replaceState(null, '', '#' + view);
    }
    closeMobileDrawer();
    renderApp();
    document.getElementById('main-content').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openMobileDrawer() {
    document.getElementById('sidebar-nav').classList.add('open');
    document.getElementById('sidebar-backdrop').hidden = false;
    document.getElementById('mobile-nav-toggle').setAttribute('aria-expanded', 'true');
  }

  function closeMobileDrawer() {
    document.getElementById('sidebar-nav').classList.remove('open');
    document.getElementById('sidebar-backdrop').hidden = true;
    document.getElementById('mobile-nav-toggle').setAttribute('aria-expanded', 'false');
  }

  function renderApp() {
    updateChrome();
    const view = state.activeView;
    const branch = getActiveBranch();
    const eyebrow = document.getElementById('view-eyebrow');
    const title = document.getElementById('view-title');
    const subtitle = document.getElementById('view-subtitle');
    const actions = document.getElementById('view-actions');
    const body = document.getElementById('view-body');

    actions.innerHTML = '';

    if (view === 'queue') {
      eyebrow.textContent = `${branch.name} (${branch.code}) · ${branch.hours}`;
      title.textContent = "Today's Queue";
      subtitle.textContent = 'Live patient tokens, staff-reviewed routing priority, and one-click front-desk visit flow.';
      actions.innerHTML = `
        <button type="button" class="btn btn-secondary" id="queue-to-triage-btn">Admin Intake &amp; Routing</button>
        <button type="button" class="btn btn-primary" id="open-walkin-btn">+ Walk-in Registration</button>
      `;
      document.getElementById('queue-to-triage-btn').addEventListener('click', () => navigate('triage'));
      document.getElementById('open-walkin-btn').addEventListener('click', openWalkInModal);
      renderQueueView(body);
    } else if (view === 'triage') {
      eyebrow.textContent = `${branch.name} · Front-Desk Administrative Intake`;
      title.textContent = 'Admin Intake & Routing';
      subtitle.textContent = 'Structured intake for scheduling, department routing, pre-visit prep, and human-reviewed escalation.';
      actions.innerHTML = `
        <button type="button" class="btn btn-secondary" id="triage-reset-btn">Clear Intake Form</button>
      `;
      document.getElementById('triage-reset-btn').addEventListener('click', () => {
        ui.triage = {
          patientName: '',
          age: 34,
          phone: '',
          complaintId: 'fever',
          duration: '1-3d',
          severity: 5,
          redFlags: {},
          notes: '',
          checkedPrep: {}
        };
        renderTriageView(body);
        showToast('Intake form reset');
      });
      renderTriageView(body);
    } else if (view === 'appointments') {
      eyebrow.textContent = `${branch.name} · Day Schedule`;
      title.textContent = 'Appointments';
      subtitle.textContent = 'Doctor-wise time slots with quick booking, rescheduling, cancellation, and queue check-in.';
      actions.innerHTML = `
        <button type="button" class="btn btn-primary" id="open-book-apt-btn">+ Book Appointment</button>
      `;
      document.getElementById('open-book-apt-btn').addEventListener('click', () => openBookAppointmentModal());
      renderAppointmentsView(body);
    } else if (view === 'reminders') {
      eyebrow.textContent = `${branch.name} · WhatsApp & SMS Automation`;
      title.textContent = 'Reminders';
      subtitle.textContent = 'Manage automated patient confirmations, arrival nudges, missed-visit recovery, and test logs.';
      actions.innerHTML = `
        <button type="button" class="btn btn-secondary" id="clear-logs-btn">Reset Log Filter</button>
      `;
      document.getElementById('clear-logs-btn').addEventListener('click', () => {
        ui.reminderLogScope = 'all';
        renderRemindersView(body);
      });
      renderRemindersView(body);
    } else if (view === 'pricing') {
      eyebrow.textContent = 'Multi-Location Network & Commercial Model';
      title.textContent = 'Network & Pricing';
      subtitle.textContent = 'Cross-branch utilization benchmarks, pilot-to-network expansion model, and annual ROI estimator.';
      actions.innerHTML = `
        <div class="currency-toggle" role="group" aria-label="Currency switch">
          <button type="button" class="currency-btn ${state.currency === 'INR' ? 'active' : ''}" data-currency="INR">INR ₹</button>
          <button type="button" class="currency-btn ${state.currency === 'USD' ? 'active' : ''}" data-currency="USD">USD $</button>
        </div>
        <button type="button" class="btn btn-primary" id="header-launch-pilot-btn">${state.pilotRequest ? 'View Pilot Request' : 'Launch 4-Week Clinic Pilot'}</button>
      `;
      actions.querySelectorAll('.currency-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.currency = btn.dataset.currency;
          saveState();
          renderApp();
        });
      });
      document.getElementById('header-launch-pilot-btn').addEventListener('click', openPilotModal);
      renderPricingView(body);
    }
  }

  /* ========================================================================
     VIEW 1: Today's Queue
     ======================================================================== */
  function triggerAutoRecoveryReminder(entry) {
    const missedRule = state.reminderRules.find((r) => r.id === 'rule-missed');
    const branch = getBranchById(entry.branchId);
    const doctor = getDoctorById(entry.doctorId);

    if (!missedRule || !missedRule.enabled) {
      return false;
    }

    const preview = renderTemplate(missedRule.template, {
      patient_name: entry.patientName,
      clinic_name: branch.name,
      doctor_name: doctor.name,
      slot_time: entry.scheduledTime,
      token: entry.token
    });

    state.reminderLogs.unshift({
      id: 'log-' + Date.now(),
      timestamp: getNowTimeString(),
      branchId: entry.branchId,
      recipient: entry.patientName,
      channel: missedRule.channel,
      ruleName: missedRule.name,
      status: 'Auto-Triggered',
      preview
    });

    entry.followUpSent = true;
    return true;
  }

  function renderQueueView(container) {
    const branch = getActiveBranch();
    const doctors = getDoctorsForBranch(branch.id);
    const branchItems = state.queue.filter((item) => item.branchId === branch.id);

    const waitingCount = branchItems.filter((i) => i.status === 'waiting').length;
    const inVisitCount = branchItems.filter((i) => i.status === 'in_consultation').length;
    const completedCount = branchItems.filter((i) => i.status === 'completed').length;
    const noShowRiskCount = branchItems.filter(
      (i) => (i.status === 'scheduled' && (i.risk === 'high' || i.risk === 'medium')) || i.status === 'no_show'
    ).length;
    const actualNoShows = branchItems.filter((i) => i.status === 'no_show').length;

    const filteredItems = branchItems.filter((item) => {
      if (ui.queueDoctorFilter !== 'all' && item.doctorId !== ui.queueDoctorFilter) return false;
      if (ui.queueStatusFilter !== 'all' && item.status !== ui.queueStatusFilter) return false;
      if (ui.queueSearch.trim()) {
        const q = ui.queueSearch.trim().toLowerCase();
        const hay = `${item.token} ${item.patientName} ${item.complaint} ${item.phone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Sort active visits first, then urgent/priority waiting, expected, completed, no-show
    const statusOrder = { in_consultation: 1, waiting: 2, scheduled: 3, completed: 4, no_show: 5 };
    const tierOrder = { urgent: 1, priority: 2, routine: 3 };
    filteredItems.sort((a, b) => {
      const sd = (statusOrder[a.status] || 9) - (statusOrder[b.status] || 9);
      if (sd !== 0) return sd;
      return (tierOrder[a.triageTier] || 9) - (tierOrder[b.triageTier] || 9);
    });

    const doctorChipsHtml = [
      `<button type="button" class="filter-chip ${ui.queueDoctorFilter === 'all' ? 'active' : ''}" data-doc="all">
        All Doctors <span class="chip-count">${branchItems.length}</span>
      </button>`,
      ...doctors.map((doc) => {
        const count = branchItems.filter((i) => i.doctorId === doc.id).length;
        const shortName = doc.name.replace(/^Dr\.\s+/, '');
        return `<button type="button" class="filter-chip ${ui.queueDoctorFilter === doc.id ? 'active' : ''}" data-doc="${esc(doc.id)}">
          ${esc(shortName)} <span class="chip-count">${count}</span>
        </button>`;
      })
    ].join('');

    const rowsHtml = filteredItems.length
      ? filteredItems.map((item) => {
          const doc = getDoctorById(item.doctorId);
          let actionsHtml = '';

          if (item.status === 'scheduled') {
            actionsHtml = `
              <button type="button" class="btn btn-primary btn-xs" data-action="check_in" data-id="${esc(item.id)}">Check In</button>
              <button type="button" class="btn btn-danger-outline btn-xs" data-action="no_show" data-id="${esc(item.id)}">Mark No-Show</button>
            `;
          } else if (item.status === 'waiting') {
            actionsHtml = `
              <button type="button" class="btn btn-primary btn-xs" data-action="start_visit" data-id="${esc(item.id)}">Start Visit</button>
              <button type="button" class="btn btn-danger-outline btn-xs" data-action="no_show" data-id="${esc(item.id)}">No-Show</button>
            `;
          } else if (item.status === 'in_consultation') {
            actionsHtml = `
              <button type="button" class="btn btn-mint btn-xs" data-action="complete" data-id="${esc(item.id)}">Complete</button>
            `;
          } else if (item.status === 'completed') {
            actionsHtml = `
              <button type="button" class="btn btn-ghost btn-xs" data-action="reopen" data-id="${esc(item.id)}">Reopen</button>
            `;
          } else if (item.status === 'no_show') {
            actionsHtml = `
              <button type="button" class="btn btn-secondary btn-xs" data-action="check_in" data-id="${esc(item.id)}">Re-check In</button>
            `;
          }

          const riskBadge = item.status === 'no_show'
            ? `<span class="badge badge-no_show">${item.followUpSent ? 'Follow-up Sent' : 'Missed'}</span>`
            : `<span class="risk-text ${esc(item.risk)}">${esc(item.risk === 'high' ? 'High Risk' : item.risk === 'medium' ? 'Medium' : 'Low')}</span>`;

          return `
            <tr>
              <td><span class="token-pill">${esc(item.token)}</span></td>
              <td>
                <div class="patient-cell-name">${esc(item.patientName)} <span class="muted text-sm">(${esc(item.age)}${esc(item.gender)})</span></div>
                <div class="patient-cell-meta">${esc(item.complaint)}</div>
                <div class="patient-cell-meta mono">${esc(item.phone)} · ${esc(item.source)}</div>
              </td>
              <td>
                <span class="badge badge-${esc(item.triageTier)}">${esc(formatTierLabel(item.triageTier))}</span>
              </td>
              <td>
                <div class="doctor-cell-name">${esc(doc.name)}</div>
                <div class="doctor-cell-spec">${esc(doc.specialty)} · ${esc(doc.room)}</div>
              </td>
              <td class="mono text-sm">
                <div>${esc(item.scheduledTime)}</div>
                <div class="muted">In: ${esc(item.checkInTime)}</div>
              </td>
              <td>${riskBadge}</td>
              <td><span class="badge badge-${esc(item.status)}">${esc(formatStatusLabel(item.status))}</span></td>
              <td><div class="row-actions">${actionsHtml}</div></td>
            </tr>
          `;
        }).join('')
      : `<tr><td colspan="8"><div class="empty-state">
          <div class="empty-state-title">No patients match your filter</div>
          <p class="text-sm">Try clearing the doctor or search filter, or register a walk-in patient.</p>
        </div></td></tr>`;

    container.innerHTML = `
      <section class="kpi-grid" aria-label="Queue metrics">
        <div class="kpi-card is-amber">
          <div class="kpi-top">
            <span class="kpi-label">Waiting</span>
            <span class="kpi-dot amber" aria-hidden="true"></span>
          </div>
          <div class="kpi-value">${waitingCount}</div>
          <div class="kpi-meta">Checked in at reception</div>
        </div>
        <div class="kpi-card is-teal">
          <div class="kpi-top">
            <span class="kpi-label">In Consultation</span>
            <span class="kpi-dot teal" aria-hidden="true"></span>
          </div>
          <div class="kpi-value">${inVisitCount}</div>
          <div class="kpi-meta">Active across ${doctors.length} doctors</div>
        </div>
        <div class="kpi-card is-spruce">
          <div class="kpi-top">
            <span class="kpi-label">Completed</span>
            <span class="kpi-dot spruce" aria-hidden="true"></span>
          </div>
          <div class="kpi-value">${completedCount}</div>
          <div class="kpi-meta">Visits wrapped up today</div>
        </div>
        <div class="kpi-card is-coral">
          <div class="kpi-top">
            <span class="kpi-label">No-Show Risk</span>
            <span class="kpi-dot coral" aria-hidden="true"></span>
          </div>
          <div class="kpi-value">${noShowRiskCount}</div>
          <div class="kpi-meta">${actualNoShows} marked no-show today</div>
        </div>
      </section>

      <section class="panel" aria-label="Active patient queue">
        <div class="panel-header">
          <div class="chip-row" role="group" aria-label="Filter queue by doctor">
            ${doctorChipsHtml}
          </div>
          <div class="toolbar-controls">
            <label for="queue-search-input" class="sr-only">Search queue</label>
            <input type="search" id="queue-search-input" class="search-input" placeholder="Search token, name, visit reason…" value="${esc(ui.queueSearch)}" />
            <label for="queue-status-select" class="sr-only">Filter by status</label>
            <select id="queue-status-select" class="control-select">
              <option value="all" ${ui.queueStatusFilter === 'all' ? 'selected' : ''}>All Statuses</option>
              <option value="waiting" ${ui.queueStatusFilter === 'waiting' ? 'selected' : ''}>Waiting</option>
              <option value="in_consultation" ${ui.queueStatusFilter === 'in_consultation' ? 'selected' : ''}>In Visit</option>
              <option value="scheduled" ${ui.queueStatusFilter === 'scheduled' ? 'selected' : ''}>Expected</option>
              <option value="completed" ${ui.queueStatusFilter === 'completed' ? 'selected' : ''}>Completed</option>
              <option value="no_show" ${ui.queueStatusFilter === 'no_show' ? 'selected' : ''}>No-Show</option>
            </select>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Token</th>
                <th>Patient &amp; Visit Reason</th>
                <th>Routing Priority</th>
                <th>Doctor</th>
                <th>Slot / Check-in</th>
                <th>Risk / Follow-up</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </section>
    `;

    // Bind doctor chips
    container.querySelectorAll('.filter-chip[data-doc]').forEach((chip) => {
      chip.addEventListener('click', () => {
        ui.queueDoctorFilter = chip.dataset.doc;
        renderQueueView(container);
      });
    });

    // Bind search & status filter
    const searchInput = document.getElementById('queue-search-input');
    searchInput.addEventListener('input', (e) => {
      ui.queueSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderQueueView(container);
      const next = document.getElementById('queue-search-input');
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    });

    document.getElementById('queue-status-select').addEventListener('change', (e) => {
      ui.queueStatusFilter = e.target.value;
      renderQueueView(container);
    });

    // Bind one-click status actions
    container.querySelectorAll('button[data-action][data-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const entry = state.queue.find((q) => q.id === btn.dataset.id);
        if (!entry) return;
        const action = btn.dataset.action;

        if (action === 'check_in') {
          entry.status = 'waiting';
          entry.checkInTime = getNowTimeString();
          entry.risk = 'low';
          showToast(`${entry.token} · ${entry.patientName} checked in`, 'success');
        } else if (action === 'start_visit') {
          entry.status = 'in_consultation';
          if (entry.checkInTime === '—') entry.checkInTime = getNowTimeString();
          showToast(`Started consultation for ${entry.patientName} (${entry.token})`, 'success');
        } else if (action === 'complete') {
          entry.status = 'completed';
          showToast(`Completed visit for ${entry.patientName}`, 'success');
        } else if (action === 'reopen') {
          entry.status = 'waiting';
          showToast(`Moved ${entry.patientName} back to Waiting`);
        } else if (action === 'no_show') {
          entry.status = 'no_show';
          entry.risk = 'high';
          const triggered = triggerAutoRecoveryReminder(entry);
          if (triggered) {
            showToast(
              `${entry.patientName} marked No-Show · Recovery reminder triggered`,
              'warning',
              'View Log',
              () => navigate('reminders')
            );
          } else {
            showToast(`${entry.patientName} marked No-Show (recovery rule paused)`, 'warning');
          }
        }

        saveState();
        updateChrome();
        renderQueueView(container);
      });
    });
  }

  function openWalkInModal() {
    const branch = getActiveBranch();
    const doctors = getDoctorsForBranch(branch.id);
    const nextToken = generateNextToken(branch.id);

    openModal({
      title: 'Walk-in Registration',
      subtitle: `${branch.name} · Next token will be ${nextToken}`,
      html: `
        <form id="walkin-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label" for="wi-name">Patient Full Name *</label>
            <input id="wi-name" class="input" type="text" required placeholder="e.g., Ramesh Iyer" />
          </div>
          <div class="form-field">
            <label class="form-label" for="wi-age">Age *</label>
            <input id="wi-age" class="input mono" type="number" min="0" max="120" required value="32" />
          </div>
          <div class="form-field">
            <label class="form-label" for="wi-gender">Gender</label>
            <select id="wi-gender" class="select">
              <option value="M">Male</option>
              <option value="F">Female</option>
              <option value="O">Other</option>
            </select>
          </div>
          <div class="form-field full">
            <label class="form-label" for="wi-phone">Mobile / WhatsApp Number *</label>
            <input id="wi-phone" class="input mono" type="tel" required placeholder="+91 98450 00000" value="+91 98" />
          </div>
          <div class="form-field">
            <label class="form-label" for="wi-doctor">Assigned Doctor *</label>
            <select id="wi-doctor" class="select">
              ${doctors.map((d) => `<option value="${esc(d.id)}">${esc(d.name)} (${esc(d.specialty)})</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="wi-tier">Staff-Reviewed Routing Priority</label>
            <select id="wi-tier" class="select">
              <option value="routine">Routine</option>
              <option value="priority" selected>Priority</option>
              <option value="urgent">Urgent (Staff Review)</option>
            </select>
          </div>
          <div class="form-field full">
            <label class="form-label" for="wi-complaint">Visit Reason *</label>
            <input id="wi-complaint" class="input" type="text" required placeholder="e.g., Fever since yesterday evening" />
          </div>
          <div class="form-field full">
            <label class="form-label" for="wi-notes">Front-Desk Notes (Optional)</label>
            <textarea id="wi-notes" class="textarea" placeholder="Accompanying family member, prior reports brought, preferred timing…"></textarea>
          </div>
          <div class="modal-actions form-field full" style="grid-column: 1 / -1;">
            <button type="button" class="btn btn-secondary" id="wi-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary">Add Token ${esc(nextToken)}</button>
          </div>
        </form>
      `,
      onMount(bodyEl) {
        bodyEl.querySelector('#wi-cancel').addEventListener('click', closeModal);
        bodyEl.querySelector('#walkin-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const name = bodyEl.querySelector('#wi-name').value.trim();
          const age = parseInt(bodyEl.querySelector('#wi-age').value, 10) || 30;
          const gender = bodyEl.querySelector('#wi-gender').value;
          const phone = bodyEl.querySelector('#wi-phone').value.trim();
          const doctorId = bodyEl.querySelector('#wi-doctor').value;
          const triageTier = bodyEl.querySelector('#wi-tier').value;
          const complaint = bodyEl.querySelector('#wi-complaint').value.trim();
          const notes = bodyEl.querySelector('#wi-notes').value.trim();

          if (!name || !complaint) return;

          const token = generateNextToken(branch.id);
          const nowStr = getNowTimeString();
          state.queue.unshift({
            id: 'q-' + Date.now(),
            branchId: branch.id,
            token,
            patientName: name,
            age,
            gender,
            phone: phone || '+91 98000 00000',
            complaint,
            triageTier,
            doctorId,
            scheduledTime: nowStr,
            checkInTime: nowStr,
            status: 'waiting',
            risk: 'low',
            source: 'Walk-in',
            followUpSent: false,
            notes
          });

          saveState();
          closeModal();
          renderApp();
          showToast(`Walk-in added: ${token} · ${name}`, 'success');
        });
      }
    });
  }

  /* ========================================================================
     VIEW 2: Admin Intake & Routing
     ======================================================================== */
  function evaluateTriage(intake, branchId) {
    const complaint = DATA.TRIAGE_COMPLAINTS.find((c) => c.id === intake.complaintId) || DATA.TRIAGE_COMPLAINTS[0];
    const age = Number(intake.age) || 0;
    const severity = Number(intake.severity) || 1;
    const checkedRedFlags = complaint.redFlags.filter((rf) => intake.redFlags[rf.id]);
    const reasons = [];

    let score = complaint.baseScore;
    reasons.push(`Default department mapping for ${complaint.title} (${complaint.specialty})`);

    if (checkedRedFlags.length > 0) {
      score += 5 + (checkedRedFlags.length - 1);
      reasons.push(`${checkedRedFlags.length} escalation flag${checkedRedFlags.length > 1 ? 's' : ''} checked for immediate staff review (${checkedRedFlags.map((r) => r.label.split(' ')[0]).join(', ')}…)`);
    }

    if (age < 5 || age >= 65) {
      score += 2;
      reasons.push(`Age band (${age} yrs) adds +2 administrative routing weight`);
    } else if (age < 12) {
      score += 1;
      reasons.push(`Pediatric age consideration (${age} yrs) adds +1 routing weight`);
    }

    if (severity >= 8) {
      score += 3;
      reasons.push(`High patient-reported discomfort (${severity}/10) flagged for staff review`);
    } else if (severity >= 5) {
      score += 1;
      reasons.push(`Moderate patient-reported discomfort (${severity}/10)`);
    }

    if (intake.duration === 'lt24' && complaint.id === 'chest') {
      score += 2;
      reasons.push('Short onset window (< 24 hours) noted for staff review');
    } else if (intake.duration === '4-7d' || intake.duration === 'gt1w') {
      score += 1;
      reasons.push('Extended duration noted — staff may offer an earlier slot');
    }

    let tier = 'routine';
    if (checkedRedFlags.length > 0 || score >= 7) {
      tier = 'urgent';
    } else if (score >= 4) {
      tier = 'priority';
    }

    // Match best available doctor at active branch
    const branchDocs = getDoctorsForBranch(branchId);
    let recommendedDoc = branchDocs.find((d) => d.specialty === complaint.specialty);
    let matchedFallback = false;
    if (!recommendedDoc) {
      recommendedDoc = branchDocs.find((d) => d.specialty === complaint.fallbackSpecialty);
      matchedFallback = true;
    }
    if (!recommendedDoc) {
      recommendedDoc = branchDocs[0];
      matchedFallback = true;
    }

    const displayScore = Math.min(10, Math.max(1, score));
    const etaNote = tier === 'urgent'
      ? 'Hold for immediate clinic staff / clinician review'
      : tier === 'priority'
        ? 'Suggested priority queue · pending staff confirmation'
        : 'Standard scheduling · next open appointment slot';

    const patientLabel = intake.patientName.trim() || 'Patient';
    const branch = getBranchById(branchId);
    const whatsappSummary = `Mediqo Admin Intake Summary (${branch.name})\nPatient: ${patientLabel} (${age}y)\nVisit Reason: ${complaint.title}\nRouting Priority: ${formatTierLabel(tier).toUpperCase()} (pending staff review)\nSuggested Doctor: ${recommendedDoc.name} (${recommendedDoc.specialty}) · ${recommendedDoc.nextSlot}\nPrep: Please carry recent reports & current meds.\nNote: Non-clinical demo summary. For emergencies call 108 / 112.`;

    return {
      complaint,
      tier,
      score: displayScore,
      reasons,
      recommendedDoc,
      matchedFallback,
      etaNote,
      checkedRedFlags,
      whatsappSummary
    };
  }

  function renderTriageView(container) {
    const branch = getActiveBranch();
    const t = ui.triage;
    const res = evaluateTriage(t, branch.id);

    container.innerHTML = `
      <div class="non-clinical-notice" role="note" aria-label="Non-clinical notice">
        <svg class="non-clinical-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <div>
          <strong>Non-Clinical Notice:</strong> Administrative demo only — does not diagnose, triage clinically, or recommend treatment. All routing priorities require clinic staff / clinician review. For emergencies, call <strong>108 / 112</strong> immediately.
        </div>
      </div>

      <div class="triage-layout">
        <!-- Left: Intake Form -->
        <section class="panel" aria-label="Administrative intake form">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Front-Desk Administrative Intake</h2>
              <p class="panel-subtitle">Capture visit details during phone, WhatsApp, or reception walk-in check-in.</p>
            </div>
          </div>
          <div class="panel-body stack-md">
            <div class="form-grid">
              <div class="form-field">
                <label class="form-label" for="tr-name">Patient Name</label>
                <input id="tr-name" class="input" type="text" placeholder="e.g., Priya Nair" value="${esc(t.patientName)}" />
              </div>
              <div class="form-field">
                <label class="form-label" for="tr-phone">WhatsApp / Phone</label>
                <input id="tr-phone" class="input mono" type="tel" placeholder="+91 98450 00000" value="${esc(t.phone)}" />
              </div>
              <div class="form-field">
                <label class="form-label" for="tr-age">Patient Age (Years)</label>
                <input id="tr-age" class="input mono" type="number" min="0" max="120" value="${esc(t.age)}" />
                <div class="age-presets">
                  <button type="button" class="preset-btn" data-age="5">Pediatric (5)</button>
                  <button type="button" class="preset-btn" data-age="34">Adult (34)</button>
                  <button type="button" class="preset-btn" data-age="68">Senior (68)</button>
                </div>
              </div>
              <div class="form-field">
                <label class="form-label" for="tr-duration">Reported Duration</label>
                <select id="tr-duration" class="select">
                  <option value="lt24" ${t.duration === 'lt24' ? 'selected' : ''}>Less than 24 hours</option>
                  <option value="1-3d" ${t.duration === '1-3d' ? 'selected' : ''}>1 – 3 days</option>
                  <option value="4-7d" ${t.duration === '4-7d' ? 'selected' : ''}>4 – 7 days</option>
                  <option value="gt1w" ${t.duration === 'gt1w' ? 'selected' : ''}>More than 1 week</option>
                  <option value="chronic" ${t.duration === 'chronic' ? 'selected' : ''}>Chronic / Ongoing</option>
                </select>
              </div>
            </div>

            <div class="stack-sm">
              <span class="form-label">Visit Category / Reason</span>
              <div class="complaint-grid">
                ${DATA.TRIAGE_COMPLAINTS.map((c) => `
                  <button type="button" class="complaint-btn ${t.complaintId === c.id ? 'active' : ''}" data-complaint="${esc(c.id)}">
                    <span class="complaint-btn-title">${esc(c.title)}</span>
                    <span class="complaint-btn-sub">${esc(c.subtitle)}</span>
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="form-field">
              <div class="slider-item-head">
                <label class="form-label" for="tr-severity">Patient-Reported Discomfort (Optional)</label>
                <span class="range-value" id="tr-severity-val">${esc(t.severity)} / 10</span>
              </div>
              <div class="range-row">
                <span class="text-sm muted">Mild</span>
                <input id="tr-severity" class="range-input" type="range" min="1" max="10" step="1" value="${esc(t.severity)}" />
                <span class="text-sm muted">Severe</span>
              </div>
            </div>

            <div class="stack-sm">
              <span class="form-label">Escalation Flags (Check any reported — requires staff / clinician review)</span>
              <div class="redflag-list">
                ${res.complaint.redFlags.map((rf) => {
                  const checked = Boolean(t.redFlags[rf.id]);
                  return `
                    <label class="redflag-toggle ${checked ? 'checked' : ''}">
                      <input type="checkbox" data-rf="${esc(rf.id)}" ${checked ? 'checked' : ''} />
                      <span>${esc(rf.label)}</span>
                    </label>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="form-field">
              <label class="form-label" for="tr-notes">Additional Front-Desk Notes</label>
              <textarea id="tr-notes" class="textarea" placeholder="Reception notes, prior reports brought, preferred timing…">${esc(t.notes)}</textarea>
            </div>
          </div>
        </section>

        <!-- Right: Staff-Reviewed Routing Summary -->
        <aside class="panel triage-result" aria-label="Suggested administrative routing summary">
          <div class="triage-banner tier-${esc(res.tier)}">
            <div>
              <div class="triage-tier-eyebrow">Staff-Reviewed Routing Priority</div>
              <div class="triage-tier-name">${esc(formatTierLabel(res.tier))} <span class="tier-review-tag">· ${res.tier === 'urgent' ? 'Staff Review' : 'Pending Review'}</span></div>
              <div class="text-sm muted">${esc(res.etaNote)}</div>
            </div>
            <div class="triage-score">
              <div class="triage-score-num">${res.score}/10</div>
              <div class="triage-score-label">Routing index</div>
            </div>
          </div>
          <div class="panel-body stack-md">
            ${res.tier === 'urgent' ? `
              <div class="urgent-alert">
                <strong>Human-Reviewed Escalation:</strong> This demo does not triage clinically. Alert clinic staff or the duty clinician immediately for review per clinic protocol. For emergencies, call <strong>108 / 112</strong> immediately.
              </div>
            ` : ''}

            <div class="triage-section">
              <span class="triage-section-label">Suggested Department &amp; Doctor</span>
              <div class="recommendation-row">
                <div>
                  <div class="doctor-cell-name">${esc(res.recommendedDoc.name)}</div>
                  <div class="doctor-cell-spec">
                    ${esc(res.recommendedDoc.specialty)} · ${esc(res.recommendedDoc.room)}
                    ${res.matchedFallback ? `<br>Fallback from ${esc(res.complaint.specialty)} at ${esc(branch.name)}` : ''}
                  </div>
                </div>
                <div style="text-align: right;">
                  <div class="mono" style="font-weight: 600; color: var(--spruce);">${esc(res.recommendedDoc.nextSlot)}</div>
                  <div class="text-sm muted">Next slot</div>
                </div>
              </div>
            </div>

            <div class="triage-section">
              <span class="triage-section-label">Routing Factors (For Staff Review)</span>
              <ul class="reason-list">
                ${res.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}
              </ul>
            </div>

            <div class="triage-section">
              <span class="triage-section-label">Front-Desk Prep Checklist</span>
              <div class="checklist">
                ${res.complaint.prepChecklist.map((item, idx) => {
                  const key = `${res.complaint.id}-${idx}`;
                  const checked = Boolean(t.checkedPrep[key]);
                  return `
                    <label class="checklist-item">
                      <input type="checkbox" data-prep="${esc(key)}" ${checked ? 'checked' : ''} />
                      <span>${esc(item)}</span>
                    </label>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="triage-section">
              <span class="triage-section-label">WhatsApp Summary Preview</span>
              <div class="whatsapp-preview">${esc(res.whatsappSummary)}</div>
            </div>

            <button type="button" class="btn btn-primary" id="book-recommended-btn" style="width: 100%; padding: 12px;">
              Book Suggested Slot · ${esc(res.recommendedDoc.name)} (${esc(res.recommendedDoc.nextSlot)})
            </button>
          </div>
        </aside>
      </div>
    `;

    // Bind reactive inputs without losing focus on text inputs
    document.getElementById('tr-name').addEventListener('input', (e) => {
      ui.triage.patientName = e.target.value;
      updateTriagePreviewText(container, res.complaint);
    });
    document.getElementById('tr-phone').addEventListener('input', (e) => {
      ui.triage.phone = e.target.value;
    });
    document.getElementById('tr-notes').addEventListener('input', (e) => {
      ui.triage.notes = e.target.value;
    });
    document.getElementById('tr-age').addEventListener('change', (e) => {
      ui.triage.age = Math.max(0, Math.min(120, parseInt(e.target.value, 10) || 0));
      renderTriageView(container);
    });
    container.querySelectorAll('.preset-btn[data-age]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.triage.age = parseInt(btn.dataset.age, 10);
        renderTriageView(container);
      });
    });
    document.getElementById('tr-duration').addEventListener('change', (e) => {
      ui.triage.duration = e.target.value;
      renderTriageView(container);
    });
    container.querySelectorAll('.complaint-btn[data-complaint]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.triage.complaintId = btn.dataset.complaint;
        ui.triage.redFlags = {};
        renderTriageView(container);
      });
    });
    const sevInput = document.getElementById('tr-severity');
    sevInput.addEventListener('input', (e) => {
      ui.triage.severity = parseInt(e.target.value, 10);
      document.getElementById('tr-severity-val').textContent = `${ui.triage.severity} / 10`;
    });
    sevInput.addEventListener('change', () => renderTriageView(container));

    container.querySelectorAll('input[data-rf]').forEach((cb) => {
      cb.addEventListener('change', () => {
        ui.triage.redFlags[cb.dataset.rf] = cb.checked;
        renderTriageView(container);
      });
    });
    container.querySelectorAll('input[data-prep]').forEach((cb) => {
      cb.addEventListener('change', () => {
        ui.triage.checkedPrep[cb.dataset.prep] = cb.checked;
      });
    });

    // Book Recommended Slot directly into Today's Queue
    document.getElementById('book-recommended-btn').addEventListener('click', () => {
      const latestRes = evaluateTriage(ui.triage, branch.id);
      const token = generateNextToken(branch.id);
      const patientName = ui.triage.patientName.trim() || 'Admin Intake Patient';
      const phone = ui.triage.phone.trim() || '+91 98450 10099';
      const nowStr = getNowTimeString();

      state.queue.unshift({
        id: 'q-' + Date.now(),
        branchId: branch.id,
        token,
        patientName,
        age: Number(ui.triage.age) || 30,
        gender: 'U',
        phone,
        complaint: latestRes.complaint.title,
        triageTier: latestRes.tier,
        doctorId: latestRes.recommendedDoc.id,
        scheduledTime: latestRes.recommendedDoc.nextSlot,
        checkInTime: latestRes.tier === 'urgent' ? nowStr : '—',
        status: latestRes.tier === 'urgent' ? 'waiting' : 'scheduled',
        risk: 'low',
        source: 'Admin Intake',
        followUpSent: false,
        notes: ui.triage.notes.trim() || `Routing index ${latestRes.score}/10 · ${latestRes.checkedRedFlags.length} escalation flag(s) · pending staff review`
      });

      // Also attach to first open slot for that doctor if available
      const openApt = state.appointments.find(
        (a) => a.branchId === branch.id && a.doctorId === latestRes.recommendedDoc.id && a.status === 'open'
      );
      if (openApt) {
        openApt.status = 'confirmed';
        openApt.patientName = patientName;
        openApt.phone = phone;
        openApt.visitType = latestRes.complaint.title;
        openApt.triageTier = latestRes.tier;
      }

      saveState();
      updateChrome();
      showToast(
        `Booked ${token} (${formatTierLabel(latestRes.tier)}) with ${latestRes.recommendedDoc.name}`,
        'success',
        "View Queue",
        () => navigate('queue')
      );
    });
  }

  function updateTriagePreviewText(container) {
    const previewEl = container.querySelector('.whatsapp-preview');
    if (!previewEl) return;
    const latest = evaluateTriage(ui.triage, state.activeBranchId);
    previewEl.textContent = latest.whatsappSummary;
  }

  /* ========================================================================
     VIEW 3: Appointments
     ======================================================================== */
  function renderAppointmentsView(container) {
    const branch = getActiveBranch();
    const doctors = getDoctorsForBranch(branch.id);
    const branchApts = state.appointments.filter((a) => a.branchId === branch.id);

    const totalSlots = branchApts.length;
    const openSlots = branchApts.filter((a) => a.status === 'open').length;
    const confirmedSlots = branchApts.filter((a) => a.status === 'confirmed' || a.status === 'booked').length;
    const doneOrMissed = branchApts.filter((a) => a.status === 'completed' || a.status === 'no_show').length;

    const visibleDocs = ui.aptDoctorFilter === 'all'
      ? doctors
      : doctors.filter((d) => d.id === ui.aptDoctorFilter);

    const scheduleHtml = visibleDocs.map((doc) => {
      const slots = branchApts.filter((a) => {
        if (a.doctorId !== doc.id) return false;
        if (ui.aptStatusFilter !== 'all' && a.status !== ui.aptStatusFilter) return false;
        return true;
      });

      const bookedCount = branchApts.filter((a) => a.doctorId === doc.id && a.status !== 'open' && a.status !== 'cancelled').length;
      const totalDocSlots = branchApts.filter((a) => a.doctorId === doc.id).length;

      const slotsHtml = slots.length
        ? slots.map((slot) => {
            let actionBtns = '';
            if (slot.status === 'open' || slot.status === 'cancelled') {
              actionBtns = `<button type="button" class="btn btn-primary btn-xs" data-apt-action="book" data-id="${esc(slot.id)}">Book Slot</button>`;
            } else if (slot.status === 'booked' || slot.status === 'confirmed') {
              actionBtns = `
                <button type="button" class="btn btn-mint btn-xs" data-apt-action="send_queue" data-id="${esc(slot.id)}">To Queue</button>
                <button type="button" class="btn btn-secondary btn-xs" data-apt-action="reschedule" data-id="${esc(slot.id)}">Reschedule</button>
                <button type="button" class="btn btn-danger-outline btn-xs" data-apt-action="cancel" data-id="${esc(slot.id)}">Cancel</button>
              `;
            }

            return `
              <div class="slot-item status-${esc(slot.status)}">
                <div class="slot-top">
                  <span class="slot-time">${esc(slot.time)}</span>
                  <span class="badge badge-${esc(slot.status)}">${esc(formatStatusLabel(slot.status))}</span>
                </div>
                ${slot.status === 'open'
                  ? `<div class="slot-detail">Available for booking</div>`
                  : `
                    <div>
                      <div class="slot-patient">${esc(slot.patientName || 'Unnamed')}</div>
                      <div class="slot-detail">${esc(slot.visitType || 'Consultation')} · ${esc(formatTierLabel(slot.triageTier))}</div>
                      <div class="slot-detail mono">${esc(slot.phone || '—')}</div>
                    </div>
                  `
                }
                ${actionBtns ? `<div class="slot-actions">${actionBtns}</div>` : ''}
              </div>
            `;
          }).join('')
        : `<p class="text-sm muted">No slots match the selected status filter for ${esc(doc.name)}.</p>`;

      return `
        <section class="panel">
          <div class="panel-header">
            <div class="doctor-schedule-header" style="width: 100%;">
              <div>
                <h2 class="panel-title">${esc(doc.name)}</h2>
                <p class="panel-subtitle">${esc(doc.specialty)} · ${esc(doc.qualifications)} · ${esc(doc.room)}</p>
              </div>
              <div class="doctor-schedule-meta mono">
                <span>${bookedCount}/${totalDocSlots} filled</span>
                <span>·</span>
                <span>${formatMoney(doc.feeInr)}/visit</span>
              </div>
            </div>
          </div>
          <div class="panel-body">
            <div class="slot-grid">${slotsHtml}</div>
          </div>
        </section>
      `;
    }).join('');

    container.innerHTML = `
      <section class="kpi-grid" aria-label="Schedule metrics">
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Total Slots Today</span></div>
          <div class="kpi-value">${totalSlots}</div>
          <div class="kpi-meta">${doctors.length} doctors on roster</div>
        </div>
        <div class="kpi-card is-teal">
          <div class="kpi-top"><span class="kpi-label">Booked / Confirmed</span><span class="kpi-dot teal"></span></div>
          <div class="kpi-value">${confirmedSlots}</div>
          <div class="kpi-meta">Upcoming visits locked in</div>
        </div>
        <div class="kpi-card is-spruce">
          <div class="kpi-top"><span class="kpi-label">Open Slots</span><span class="kpi-dot spruce"></span></div>
          <div class="kpi-value">${openSlots}</div>
          <div class="kpi-meta">Ready for walk-ins or intake</div>
        </div>
        <div class="kpi-card is-amber">
          <div class="kpi-top"><span class="kpi-label">Wrapped / No-Show</span><span class="kpi-dot amber"></span></div>
          <div class="kpi-value">${doneOrMissed}</div>
          <div class="kpi-meta">Earlier slots reconciled</div>
        </div>
      </section>

      <div class="toolbar">
        <div class="chip-row" role="group" aria-label="Filter appointments by doctor">
          <button type="button" class="filter-chip ${ui.aptDoctorFilter === 'all' ? 'active' : ''}" data-apt-doc="all">All Doctors</button>
          ${doctors.map((d) => `
            <button type="button" class="filter-chip ${ui.aptDoctorFilter === d.id ? 'active' : ''}" data-apt-doc="${esc(d.id)}">
              ${esc(d.name.replace(/^Dr\.\s+/, ''))}
            </button>
          `).join('')}
        </div>
        <div class="toolbar-controls">
          <label for="apt-status-filter" class="sr-only">Filter appointment status</label>
          <select id="apt-status-filter" class="control-select">
            <option value="all" ${ui.aptStatusFilter === 'all' ? 'selected' : ''}>All Slot Statuses</option>
            <option value="open" ${ui.aptStatusFilter === 'open' ? 'selected' : ''}>Open</option>
            <option value="confirmed" ${ui.aptStatusFilter === 'confirmed' ? 'selected' : ''}>Confirmed</option>
            <option value="booked" ${ui.aptStatusFilter === 'booked' ? 'selected' : ''}>Booked</option>
            <option value="completed" ${ui.aptStatusFilter === 'completed' ? 'selected' : ''}>Completed</option>
            <option value="no_show" ${ui.aptStatusFilter === 'no_show' ? 'selected' : ''}>No-Show</option>
            <option value="cancelled" ${ui.aptStatusFilter === 'cancelled' ? 'selected' : ''}>Cancelled</option>
          </select>
        </div>
      </div>

      <div class="doctor-schedule-list">
        ${scheduleHtml}
      </div>
    `;

    container.querySelectorAll('.filter-chip[data-apt-doc]').forEach((chip) => {
      chip.addEventListener('click', () => {
        ui.aptDoctorFilter = chip.dataset.aptDoc;
        renderAppointmentsView(container);
      });
    });

    document.getElementById('apt-status-filter').addEventListener('change', (e) => {
      ui.aptStatusFilter = e.target.value;
      renderAppointmentsView(container);
    });

    container.querySelectorAll('button[data-apt-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = state.appointments.find((a) => a.id === btn.dataset.id);
        if (!slot) return;
        const action = btn.dataset.aptAction;

        if (action === 'book') {
          openBookAppointmentModal(slot.id);
        } else if (action === 'reschedule') {
          openRescheduleModal(slot.id);
        } else if (action === 'cancel') {
          const oldName = slot.patientName;
          slot.status = 'cancelled';
          saveState();
          renderAppointmentsView(container);
          showToast(`Cancelled ${slot.time} slot for ${oldName}`, 'warning');
        } else if (action === 'send_queue') {
          const exists = state.queue.find(
            (q) => q.branchId === slot.branchId && q.patientName === slot.patientName && q.scheduledTime === slot.time
          );
          if (exists) {
            showToast(`${slot.patientName} is already in Today's Queue (${exists.token})`);
            return;
          }
          const token = generateNextToken(slot.branchId);
          state.queue.unshift({
            id: 'q-' + Date.now(),
            branchId: slot.branchId,
            token,
            patientName: slot.patientName,
            age: 35,
            gender: 'U',
            phone: slot.phone || '+91 98000 00000',
            complaint: slot.visitType || 'Scheduled Visit',
            triageTier: slot.triageTier || 'routine',
            doctorId: slot.doctorId,
            scheduledTime: slot.time,
            checkInTime: getNowTimeString(),
            status: 'waiting',
            risk: 'low',
            source: 'Appointment',
            followUpSent: false,
            notes: 'Checked in from Appointments view.'
          });
          saveState();
          updateChrome();
          showToast(`Checked in ${slot.patientName} as ${token}`, 'success', 'View Queue', () => navigate('queue'));
        }
      });
    });
  }

  function openBookAppointmentModal(preselectedSlotId) {
    const branch = getActiveBranch();
    const openSlots = state.appointments.filter(
      (a) => a.branchId === branch.id && (a.status === 'open' || a.status === 'cancelled')
    );

    if (!openSlots.length) {
      showToast(`No open slots remaining at ${branch.name}`, 'warning');
      return;
    }

    const defaultSlotId = preselectedSlotId || openSlots[0].id;

    openModal({
      title: 'Book Appointment Slot',
      subtitle: `${branch.name} · Select an available doctor slot`,
      html: `
        <form id="book-apt-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label" for="ba-slot">Available Doctor &amp; Time *</label>
            <select id="ba-slot" class="select">
              ${openSlots.map((s) => {
                const d = getDoctorById(s.doctorId);
                return `<option value="${esc(s.id)}" ${s.id === defaultSlotId ? 'selected' : ''}>${esc(s.time)} — ${esc(d.name)} (${esc(d.specialty)})</option>`;
              }).join('')}
            </select>
          </div>
          <div class="form-field full">
            <label class="form-label" for="ba-name">Patient Name *</label>
            <input id="ba-name" class="input" type="text" required placeholder="e.g., Shreya Kulkarni" />
          </div>
          <div class="form-field">
            <label class="form-label" for="ba-phone">Phone / WhatsApp *</label>
            <input id="ba-phone" class="input mono" type="tel" required placeholder="+91 98450 00000" value="+91 98" />
          </div>
          <div class="form-field">
            <label class="form-label" for="ba-tier">Staff-Reviewed Routing Priority</label>
            <select id="ba-tier" class="select">
              <option value="routine">Routine</option>
              <option value="priority">Priority</option>
              <option value="urgent">Urgent (Staff Review)</option>
            </select>
          </div>
          <div class="form-field full">
            <label class="form-label" for="ba-visit">Reason / Visit Type *</label>
            <input id="ba-visit" class="input" type="text" required placeholder="e.g., Follow-up, Skin allergy, Lab review" />
          </div>
          <div class="modal-actions form-field full" style="grid-column: 1 / -1;">
            <button type="button" class="btn btn-secondary" id="ba-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary">Confirm Booking</button>
          </div>
        </form>
      `,
      onMount(bodyEl) {
        bodyEl.querySelector('#ba-cancel').addEventListener('click', closeModal);
        bodyEl.querySelector('#book-apt-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const slotId = bodyEl.querySelector('#ba-slot').value;
          const slot = state.appointments.find((a) => a.id === slotId);
          if (!slot) return;
          slot.patientName = bodyEl.querySelector('#ba-name').value.trim();
          slot.phone = bodyEl.querySelector('#ba-phone').value.trim();
          slot.triageTier = bodyEl.querySelector('#ba-tier').value;
          slot.visitType = bodyEl.querySelector('#ba-visit').value.trim();
          slot.status = 'confirmed';
          saveState();
          closeModal();
          renderApp();
          showToast(`Slot ${slot.time} confirmed for ${slot.patientName}`, 'success');
        });
      }
    });
  }

  function openRescheduleModal(slotId) {
    const slot = state.appointments.find((a) => a.id === slotId);
    if (!slot) return;
    const targets = state.appointments.filter(
      (a) => a.branchId === slot.branchId && a.id !== slot.id && (a.status === 'open' || a.status === 'cancelled')
    );

    if (!targets.length) {
      showToast('No other open slots available to reschedule into', 'warning');
      return;
    }

    const currDoc = getDoctorById(slot.doctorId);

    openModal({
      title: 'Reschedule Appointment',
      subtitle: `Moving ${slot.patientName} from ${slot.time} (${currDoc.name})`,
      html: `
        <form id="resched-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label" for="rs-target">New Open Slot</label>
            <select id="rs-target" class="select">
              ${targets.map((t) => {
                const d = getDoctorById(t.doctorId);
                return `<option value="${esc(t.id)}">${esc(t.time)} — ${esc(d.name)} (${esc(d.specialty)})</option>`;
              }).join('')}
            </select>
          </div>
          <div class="modal-actions form-field full" style="grid-column: 1 / -1;">
            <button type="button" class="btn btn-secondary" id="rs-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary">Move Appointment</button>
          </div>
        </form>
      `,
      onMount(bodyEl) {
        bodyEl.querySelector('#rs-cancel').addEventListener('click', closeModal);
        bodyEl.querySelector('#resched-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const targetId = bodyEl.querySelector('#rs-target').value;
          const target = state.appointments.find((a) => a.id === targetId);
          if (!target) return;

          target.patientName = slot.patientName;
          target.phone = slot.phone;
          target.visitType = slot.visitType;
          target.triageTier = slot.triageTier;
          target.status = 'confirmed';

          slot.patientName = '';
          slot.phone = '';
          slot.visitType = '';
          slot.triageTier = 'routine';
          slot.status = 'open';

          saveState();
          closeModal();
          renderApp();
          showToast(`Rescheduled ${target.patientName} to ${target.time}`, 'success');
        });
      }
    });
  }

  /* ========================================================================
     VIEW 4: Reminders
     ======================================================================== */
  function renderRemindersView(container) {
    const branch = getActiveBranch();
    const samplePatient = state.queue.find((q) => q.branchId === branch.id) || {
      patientName: 'Aarav Sharma',
      token: `${branch.prefix}-101`,
      doctorId: getDoctorsForBranch(branch.id)[0].id,
      scheduledTime: '11:00 AM'
    };
    const sampleDoctor = getDoctorById(samplePatient.doctorId);
    const sampleVars = {
      patient_name: samplePatient.patientName,
      clinic_name: branch.name,
      doctor_name: sampleDoctor.name,
      slot_time: samplePatient.scheduledTime,
      token: samplePatient.token
    };

    const rulesHtml = state.reminderRules.map((rule) => {
      const preview = renderTemplate(rule.template, sampleVars);
      return `
        <article class="rule-card ${rule.enabled ? '' : 'is-disabled'}" data-rule-card="${esc(rule.id)}">
          <div class="rule-header">
            <div>
              <h2 class="rule-title">${esc(rule.name)}</h2>
              <div class="rule-meta-row">
                <span class="badge ${rule.enabled ? 'badge-confirmed' : 'badge-neutral'}">${esc(rule.channel)}</span>
                <span class="mono">${esc(rule.timing)}</span>
              </div>
            </div>
            <button
              type="button"
              class="switch-btn"
              role="switch"
              aria-checked="${rule.enabled ? 'true' : 'false'}"
              aria-label="Toggle ${esc(rule.name)}"
              data-toggle-rule="${esc(rule.id)}"
            ></button>
          </div>

          <div class="form-field">
            <label class="form-label" for="tpl-${esc(rule.id)}">Message Copy</label>
            <textarea class="textarea" id="tpl-${esc(rule.id)}" data-tpl-rule="${esc(rule.id)}">${esc(rule.template)}</textarea>
            <div class="token-chips" aria-label="Insert dynamic variables">
              ${['{patient_name}', '{clinic_name}', '{doctor_name}', '{slot_time}', '{token}'].map((tok) => `
                <button type="button" class="var-chip" data-insert-rule="${esc(rule.id)}" data-tok="${esc(tok)}">${esc(tok)}</button>
              `).join('')}
            </div>
          </div>

          <div class="stack-sm">
            <span class="triage-section-label">Live Preview (${esc(branch.name)})</span>
            <div class="whatsapp-preview" id="preview-${esc(rule.id)}">${esc(preview)}</div>
          </div>

          <div class="rule-footer">
            <div class="rule-stats mono">${esc(rule.deliveryRate)} delivered · ${esc(rule.responseRate)}</div>
            <div class="inline-gap">
              <button type="button" class="btn btn-secondary btn-xs" data-save-rule="${esc(rule.id)}">Save Copy</button>
              <button type="button" class="btn btn-primary btn-xs" data-test-rule="${esc(rule.id)}">Send Test Reminder</button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    const logs = ui.reminderLogScope === 'branch'
      ? state.reminderLogs.filter((l) => l.branchId === branch.id)
      : state.reminderLogs;

    const logRowsHtml = logs.length
      ? logs.map((log) => {
          const b = getBranchById(log.branchId);
          return `
            <tr>
              <td class="mono text-sm">${esc(log.timestamp)}</td>
              <td><span class="badge badge-neutral">${esc(b.prefix)}</span></td>
              <td style="font-weight: 600;">${esc(log.recipient)}</td>
              <td>${esc(log.channel)}</td>
              <td>${esc(log.ruleName)}</td>
              <td><span class="badge ${log.status === 'Auto-Triggered' ? 'badge-priority' : 'badge-delivered'}">${esc(log.status)}</span></td>
              <td class="text-sm muted" style="max-width: 320px;">${esc(log.preview)}</td>
            </tr>
          `;
        }).join('')
      : `<tr><td colspan="7"><div class="empty-state">
          <div class="empty-state-title">No delivery logs yet for this filter</div>
          <p class="text-sm">Click “Send Test Reminder” on any rule above or switch to All Branches.</p>
        </div></td></tr>`;

    container.innerHTML = `
      <section class="rules-grid" aria-label="Automated reminder rules">
        ${rulesHtml}
      </section>

      <section class="panel" aria-label="Reminder delivery log">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Recent Delivery Log</h2>
            <p class="panel-subtitle">Simulated WhatsApp &amp; SMS sends, plus automatic missed-visit recovery triggers from Today's Queue.</p>
          </div>
          <div class="chip-row">
            <button type="button" class="filter-chip ${ui.reminderLogScope === 'branch' ? 'active' : ''}" data-log-scope="branch">${esc(branch.name)}</button>
            <button type="button" class="filter-chip ${ui.reminderLogScope === 'all' ? 'active' : ''}" data-log-scope="all">All Branches (${state.reminderLogs.length})</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Branch</th>
                <th>Recipient</th>
                <th>Channel</th>
                <th>Rule</th>
                <th>Status</th>
                <th>Message Preview</th>
              </tr>
            </thead>
            <tbody>
              ${logRowsHtml}
            </tbody>
          </table>
        </div>
      </section>
    `;

    // Live template preview updates
    container.querySelectorAll('textarea[data-tpl-rule]').forEach((ta) => {
      ta.addEventListener('input', () => {
        const previewEl = document.getElementById(`preview-${ta.dataset.tplRule}`);
        if (previewEl) previewEl.textContent = renderTemplate(ta.value, sampleVars);
      });
    });

    // Variable chip insertion
    container.querySelectorAll('button[data-insert-rule]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const ruleId = chip.dataset.insertRule;
        const ta = document.getElementById(`tpl-${ruleId}`);
        if (!ta) return;
        const tok = chip.dataset.tok;
        const start = ta.selectionStart || ta.value.length;
        const end = ta.selectionEnd || ta.value.length;
        ta.value = ta.value.slice(0, start) + tok + ta.value.slice(end);
        ta.focus();
        ta.setSelectionRange(start + tok.length, start + tok.length);
        const previewEl = document.getElementById(`preview-${ruleId}`);
        if (previewEl) previewEl.textContent = renderTemplate(ta.value, sampleVars);
      });
    });

    // Toggle switches
    container.querySelectorAll('button[data-toggle-rule]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rule = state.reminderRules.find((r) => r.id === btn.dataset.toggleRule);
        if (!rule) return;
        rule.enabled = !rule.enabled;
        saveState();
        updateChrome();
        renderRemindersView(container);
        showToast(`${rule.name} ${rule.enabled ? 'enabled' : 'paused'}`, rule.enabled ? 'success' : '');
      });
    });

    // Save template copy
    container.querySelectorAll('button[data-save-rule]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rule = state.reminderRules.find((r) => r.id === btn.dataset.saveRule);
        const ta = document.getElementById(`tpl-${btn.dataset.saveRule}`);
        if (!rule || !ta) return;
        rule.template = ta.value.trim() || rule.template;
        saveState();
        showToast(`Saved template for ${rule.name}`, 'success');
      });
    });

    // Send test reminder
    container.querySelectorAll('button[data-test-rule]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rule = state.reminderRules.find((r) => r.id === btn.dataset.testRule);
        const ta = document.getElementById(`tpl-${btn.dataset.testRule}`);
        if (!rule || !ta) return;

        const rendered = renderTemplate(ta.value, sampleVars);
        state.reminderLogs.unshift({
          id: 'log-' + Date.now(),
          timestamp: getNowTimeString(),
          branchId: branch.id,
          recipient: samplePatient.patientName,
          channel: rule.channel,
          ruleName: rule.name,
          status: 'Delivered',
          preview: rendered
        });
        saveState();
        renderRemindersView(container);
        showToast(`Test ${rule.channel} sent to ${samplePatient.patientName}`, 'success');
      });
    });

    container.querySelectorAll('button[data-log-scope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.reminderLogScope = btn.dataset.logScope;
        renderRemindersView(container);
      });
    });
  }

  /* ========================================================================
     VIEW 5: Network & Pricing
     ======================================================================== */
  function buildBranchComparisonSvg() {
    const branches = DATA.BRANCHES;
    const width = 520;
    const height = 270;
    const padLeft = 42;
    const padRight = 20;
    const padTop = 22;
    const padBottom = 56;
    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;

    const gridLines = [0, 25, 50, 75, 100].map((tick) => {
      const y = padTop + chartH - (tick / 100) * chartH;
      return `
        <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="#D8E4E2" stroke-width="1" ${tick === 0 ? '' : 'stroke-dasharray="3 3"'} />
        <text x="${padLeft - 8}" y="${y + 4}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="10.5" fill="#526B68">${tick}%</text>
      `;
    }).join('');

    const groupW = chartW / branches.length;
    const barW = 34;
    const gap = 10;

    const bars = branches.map((b, idx) => {
      const cx = padLeft + groupW * idx + groupW / 2;
      const utilVal = b.metrics.utilizationPct;
      const nsVal = b.metrics.noShowReductionPct;

      const utilH = (utilVal / 100) * chartH;
      const nsH = (nsVal / 100) * chartH;
      const utilX = cx - barW - gap / 2;
      const nsX = cx + gap / 2;
      const utilY = padTop + chartH - utilH;
      const nsY = padTop + chartH - nsH;

      const labelShort = b.name.replace(' Main', '').replace(' Annex', '').replace(' Clinic', '');
      return `
        <g>
          <rect x="${utilX}" y="${utilY}" width="${barW}" height="${utilH}" rx="4" fill="#0D9488">
            <title>${esc(b.name)} Utilization: ${utilVal}%</title>
          </rect>
          <text x="${utilX + barW / 2}" y="${utilY - 6}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="600" fill="#115E59">${utilVal}%</text>

          <rect x="${nsX}" y="${nsY}" width="${barW}" height="${nsH}" rx="4" fill="#E05A47">
            <title>${esc(b.name)} No-Show Reduction: ${nsVal}%</title>
          </rect>
          <text x="${nsX + barW / 2}" y="${nsY - 6}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="600" fill="#B53E2E">${nsVal}%</text>

          <text x="${cx}" y="${padTop + chartH + 19}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="12" font-weight="600" fill="#102221">${esc(labelShort)}</text>
          <text x="${cx}" y="${padTop + chartH + 34}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" fill="#6C8380">${esc(b.code)}</text>
        </g>
      `;
    }).join('');

    return `
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Grouped bar chart comparing slot utilization percentage and no-show reduction percentage across Indiranagar, Koramangala, and Whitefield branches">
        ${gridLines}
        ${bars}
      </svg>
    `;
  }

  function calculateRoi() {
    const r = state.roiInputs;
    const clinics = Number(r.clinics) || 1;
    const doctorsPerClinic = Number(r.doctorsPerClinic) || 1;
    const recoveredPerWeek = Number(r.noShowsRecoveredPerWeek) || 1;
    const avgFeeInr = Number(r.avgConsultFeeInr) || COMMERCIAL.defaultConsultFeeInr;

    const discountRule = COMMERCIAL.volumeDiscounts.find((d) => clinics >= d.minClinics);
    const discountPct = discountRule ? discountRule.discount : 0;
    const effectiveMonthlyPerClinic = COMMERCIAL.monthlyPerClinicInr * (1 - discountPct);
    const annualSubCostInr = clinics * effectiveMonthlyPerClinic * 12;

    const annualVisitsRecovered = clinics * recoveredPerWeek * 50; // 50 clinic operating weeks/yr
    const annualRevenueRecoveredInr = annualVisitsRecovered * avgFeeInr;
    const netAnnualBenefitInr = annualRevenueRecoveredInr - annualSubCostInr;
    const roiMultiple = annualSubCostInr > 0 ? annualRevenueRecoveredInr / annualSubCostInr : 0;
    const paybackWeeks = annualRevenueRecoveredInr > 0
      ? (annualSubCostInr / (annualRevenueRecoveredInr / 50))
      : 0;

    const recommendedTier = clinics >= COMMERCIAL.networkThresholdClinics
      ? 'Multi-Location Healthcare Network'
      : clinics === 1
        ? 'Clinic Pilot → Per-Clinic Subscription'
        : 'Per-Clinic Subscription (2 Branches)';

    return {
      clinics,
      doctorsPerClinic,
      recoveredPerWeek,
      avgFeeInr,
      discountRule,
      discountPct,
      effectiveMonthlyPerClinic,
      annualSubCostInr,
      annualVisitsRecovered,
      annualRevenueRecoveredInr,
      netAnnualBenefitInr,
      roiMultiple,
      paybackWeeks,
      recommendedTier
    };
  }

  function renderPricingView(container) {
    const branches = DATA.BRANCHES;
    const totalDailyVisits = branches.reduce((s, b) => s + b.metrics.dailyVisits, 0);
    const avgUtil = Math.round(branches.reduce((s, b) => s + b.metrics.utilizationPct, 0) / branches.length);
    const avgNsRed = Math.round(branches.reduce((s, b) => s + b.metrics.noShowReductionPct, 0) / branches.length);
    const totalMonthlyRecovered = branches.reduce((s, b) => s + b.metrics.monthlyRecoveredInr, 0);

    const roi = calculateRoi();

    const pilotBannerHtml = state.pilotRequest ? `
      <div class="pilot-confirmation-banner">
        <div>
          <div class="pilot-confirmation-title">4-Week Clinic Pilot Scheduled · ${esc(state.pilotRequest.clinicName)}</div>
          <div class="pilot-confirmation-sub">
            Contact: ${esc(state.pilotRequest.contactName)} (${esc(state.pilotRequest.phone)}) · Start target: <span class="mono">${esc(state.pilotRequest.startDate)}</span> · ${esc(state.pilotRequest.city)} (${esc(state.pilotRequest.branchCount)} branch${state.pilotRequest.branchCount > 1 ? 'es' : ''})
          </div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="edit-pilot-banner-btn">Update Details</button>
      </div>
    ` : '';

    const feeMin = 300;
    const feeMax = 2000;

    container.innerHTML = `
      ${pilotBannerHtml}

      <!-- Network Roll-up KPIs -->
      <section class="kpi-grid" aria-label="Network roll-up metrics">
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Network Daily Visits</span></div>
          <div class="kpi-value">${totalDailyVisits}</div>
          <div class="kpi-meta">Across ${branches.length} active Bengaluru branches</div>
        </div>
        <div class="kpi-card is-teal">
          <div class="kpi-top"><span class="kpi-label">Avg Slot Utilization</span><span class="kpi-dot teal"></span></div>
          <div class="kpi-value">${avgUtil}%</div>
          <div class="kpi-meta">Centralized cross-branch routing</div>
        </div>
        <div class="kpi-card is-coral">
          <div class="kpi-top"><span class="kpi-label">Avg No-Show Reduction</span><span class="kpi-dot coral"></span></div>
          <div class="kpi-value">${avgNsRed}%</div>
          <div class="kpi-meta">Via WhatsApp nudges &amp; recovery</div>
        </div>
        <div class="kpi-card is-spruce">
          <div class="kpi-top"><span class="kpi-label">Monthly Recovered Rev</span><span class="kpi-dot spruce"></span></div>
          <div class="kpi-value">${formatMoneyCompact(totalMonthlyRecovered)}</div>
          <div class="kpi-meta">From missed-visit backfill</div>
        </div>
      </section>

      <!-- Branch Chart + Roll-up Table -->
      <section class="analytics-grid" aria-label="Branch performance analytics">
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Utilization vs. No-Show Reduction</h2>
              <p class="panel-subtitle">Branch benchmark comparison (30-day rolling)</p>
            </div>
            <div class="chart-legend">
              <span class="legend-item"><span class="legend-swatch" style="background: #0D9488;"></span>Utilization</span>
              <span class="legend-item"><span class="legend-swatch" style="background: #E05A47;"></span>No-Show Drop</span>
            </div>
          </div>
          <div class="panel-body">
            <div class="svg-chart-wrap">${buildBranchComparisonSvg()}</div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Multi-Location Roll-Up</h2>
              <p class="panel-subtitle">Click any branch to switch the live front-desk console.</p>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table" style="min-width: 600px;">
              <thead>
                <tr>
                  <th>Branch</th>
                  <th>Doctors</th>
                  <th>Daily Visits</th>
                  <th>Utilization</th>
                  <th>No-Show Before → After</th>
                  <th>Wait Drop</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${branches.map((b) => `
                  <tr>
                    <td>
                      <div class="doctor-cell-name">${esc(b.name)}</div>
                      <div class="patient-cell-meta mono">${esc(b.code)} · ${esc(b.metrics.status)}</div>
                    </td>
                    <td class="mono">${b.metrics.doctorsCount}</td>
                    <td class="mono">${b.metrics.dailyVisits}</td>
                    <td><span class="badge badge-routine mono">${b.metrics.utilizationPct}%</span></td>
                    <td class="mono text-sm">
                      ${b.metrics.noShowBeforePct}% → <strong style="color: var(--spruce);">${b.metrics.noShowAfterPct}%</strong>
                      <span class="muted">(-${b.metrics.noShowReductionPct}%)</span>
                    </td>
                    <td class="mono text-sm">-${b.metrics.waitDropMins} min</td>
                    <td>
                      ${b.id === state.activeBranchId
                        ? `<span class="badge badge-confirmed">Active</span>`
                        : `<button type="button" class="btn btn-secondary btn-xs" data-switch-branch="${esc(b.id)}">Switch</button>`
                      }
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- Commercial Model Progression -->
      <section aria-label="Mediqo commercial model">
        <div style="margin-bottom: 12px;">
          <h2 class="panel-title" style="font-size: 1.15rem;">Commercial Model: Pilot to Multi-Location Network</h2>
          <p class="panel-subtitle">Clear land-and-expand path tailored for independent clinics and regional healthcare chains.</p>
        </div>
        <div class="pricing-tiers-grid">
          <article class="tier-card is-highlighted">
            <div>
              <div class="tier-stage">Initial Sales Model</div>
              <h3 class="tier-name">Clinic Pilot</h3>
            </div>
            <div>
              <span class="tier-price">${formatMoney(COMMERCIAL.pilotPriceInr)}</span>
              <span class="tier-price-unit">/ 4-week pilot</span>
            </div>
            <p class="tier-desc">Low-friction rollout for 1 clinic to prove no-show recovery and smoother front-desk intake before committing annually.</p>
            <ul class="tier-features">
              <li>1 clinic setup with full front-desk onboarding</li>
              <li>WhatsApp booking &amp; automated reminder flows</li>
              <li>Admin intake &amp; scheduling routing setup</li>
              <li>End-of-pilot utilization &amp; no-show ROI report</li>
            </ul>
            <button type="button" class="btn btn-primary" id="card-launch-pilot-btn">
              ${state.pilotRequest ? 'Update Pilot Request' : 'Launch 4-Week Clinic Pilot'}
            </button>
          </article>

          <article class="tier-card">
            <div>
              <div class="tier-stage">Recurring Model</div>
              <h3 class="tier-name">Per-Clinic Subscription</h3>
            </div>
            <div>
              <span class="tier-price">${formatMoney(COMMERCIAL.monthlyPerClinicInr)}</span>
              <span class="tier-price-unit">/ clinic / month</span>
            </div>
            <p class="tier-desc">Predictable SaaS fee covering your entire reception desk, doctors, queues, and automated patient messaging.</p>
            <ul class="tier-features">
              <li>Unlimited doctors &amp; front-desk staff seats</li>
              <li>Unlimited WhatsApp / SMS reminder rules</li>
              <li>Live queue board, walk-in tokens &amp; CSV export</li>
              <li>Continuous routing &amp; message template tuning</li>
            </ul>
            <button type="button" class="btn btn-secondary" id="card-select-sub-btn">Estimate Subscription ROI ↓</button>
          </article>

          <article class="tier-card">
            <div>
              <div class="tier-stage">Expansion Opportunity</div>
              <h3 class="tier-name">Multi-Location Healthcare Network</h3>
            </div>
            <div>
              <span class="tier-price">${formatMoney(roi.clinics >= 3 ? roi.effectiveMonthlyPerClinic : COMMERCIAL.monthlyPerClinicInr * 0.88)}</span>
              <span class="tier-price-unit">/ clinic / mo est.</span>
            </div>
            <p class="tier-desc">Built for 3+ branches scaling unified scheduling, analytics, and B2B corporate wellness tie-ups.</p>
            <ul class="tier-features">
              <li>Centralized multi-branch scheduling &amp; overflow</li>
              <li>Cross-branch EHR &amp; utilization analytics</li>
              <li>Corporate tie-ups &amp; bulk wellness portals</li>
              <li>Volume discounts (6% at 3+, 12% at 5+, 20% at 10+)</li>
            </ul>
            <button type="button" class="btn btn-mint" id="card-network-pilot-btn">Book Network Rollout</button>
          </article>
        </div>
      </section>

      <!-- Interactive ROI Calculator -->
      <section class="panel" id="roi-calculator-section" aria-label="Interactive ROI estimator">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Interactive Expansion &amp; ROI Estimator</h2>
            <p class="panel-subtitle">Adjust clinic count, team size, and recovered no-shows to model annual impact in ${esc(state.currency)}.</p>
          </div>
          <div class="currency-toggle" role="group" aria-label="ROI currency switch">
            <button type="button" class="currency-btn ${state.currency === 'INR' ? 'active' : ''}" data-roi-currency="INR">INR ₹</button>
            <button type="button" class="currency-btn ${state.currency === 'USD' ? 'active' : ''}" data-roi-currency="USD">USD $</button>
          </div>
        </div>
        <div class="panel-body">
          <div class="roi-layout">
            <div class="slider-group">
              <div>
                <div class="slider-item-head">
                  <label class="form-label" for="roi-clinics">Number of Clinics</label>
                  <span class="range-value" id="roi-clinics-val">${roi.clinics}</span>
                </div>
                <input id="roi-clinics" class="range-input" style="width: 100%;" type="range" min="1" max="25" step="1" value="${roi.clinics}" />
                <div class="form-hint">1–2 clinics: standard rate · 3+ clinics: multi-location volume discount</div>
              </div>

              <div>
                <div class="slider-item-head">
                  <label class="form-label" for="roi-doctors">Doctors per Clinic</label>
                  <span class="range-value" id="roi-doctors-val">${roi.doctorsPerClinic}</span>
                </div>
                <input id="roi-doctors" class="range-input" style="width: 100%;" type="range" min="1" max="15" step="1" value="${roi.doctorsPerClinic}" />
                <div class="form-hint" id="roi-doctors-hint">Unlimited doctors included on per-clinic subscription (${roi.clinics * roi.doctorsPerClinic} total doctors)</div>
              </div>

              <div>
                <div class="slider-item-head">
                  <label class="form-label" for="roi-noshows">Estimated No-Shows Recovered / Week / Clinic</label>
                  <span class="range-value" id="roi-noshows-val">${roi.recoveredPerWeek}</span>
                </div>
                <input id="roi-noshows" class="range-input" style="width: 100%;" type="range" min="2" max="30" step="1" value="${roi.recoveredPerWeek}" />
                <div class="form-hint" id="roi-visits-hint">50 operating weeks/yr = ${roi.annualVisitsRecovered.toLocaleString('en-IN')} recovered visits/year</div>
              </div>

              <div>
                <div class="slider-item-head">
                  <label class="form-label" for="roi-fee">Average Consultation Fee</label>
                  <span class="range-value" id="roi-fee-val">${formatMoney(roi.avgFeeInr)}</span>
                </div>
                <input id="roi-fee" class="range-input" style="width: 100%;" type="range" min="${feeMin}" max="${feeMax}" step="50" value="${roi.avgFeeInr}" />
                <div class="form-hint">Blended across GP &amp; specialist consultations</div>
              </div>
            </div>

            <div class="roi-summary" id="roi-summary-box">
              <div>
                <div class="roi-rec-tier" id="roi-rec-tier">${esc(roi.recommendedTier)}</div>
                <div class="text-sm muted" style="margin-top: 2px;">Estimated Net Annual Gain</div>
                <div class="roi-net-value" id="roi-net-gain">${formatMoney(roi.netAnnualBenefitInr)}</div>
              </div>

              <div class="roi-breakdown">
                <div class="roi-row">
                  <span class="roi-row-label">Annual Revenue Recovered</span>
                  <span class="roi-row-value" style="color: var(--spruce);" id="roi-rev-rec">${formatMoney(roi.annualRevenueRecoveredInr)}</span>
                </div>
                <div class="roi-row">
                  <span class="roi-row-label">Annual Subscription Cost</span>
                  <span class="roi-row-value" id="roi-sub-cost">${formatMoney(roi.annualSubCostInr)}</span>
                </div>
                <div class="roi-row">
                  <span class="roi-row-label">Effective Rate / Clinic / Mo</span>
                  <span class="roi-row-value" id="roi-eff-rate">${formatMoney(roi.effectiveMonthlyPerClinic)}</span>
                </div>
                <div class="roi-row">
                  <span class="roi-row-label">ROI Multiple</span>
                  <span class="roi-row-value" style="color: var(--teal);" id="roi-multiple">${roi.roiMultiple.toFixed(1)}×</span>
                </div>
                <div class="roi-row">
                  <span class="roi-row-label">Estimated Payback</span>
                  <span class="roi-row-value" id="roi-payback">${roi.paybackWeeks.toFixed(1)} weeks</span>
                </div>
              </div>

              <div id="roi-discount-note" class="text-sm" style="color: var(--spruce); font-weight: 600;">
                ${roi.discountRule ? `Includes ${roi.discountRule.label}.` : `Start with 1 clinic pilot at ${formatMoney(COMMERCIAL.pilotPriceInr)} for 4 weeks.`}
              </div>

              <button type="button" class="btn btn-primary" id="roi-launch-pilot-btn">
                ${state.pilotRequest ? 'View Scheduled Pilot' : 'Launch 4-Week Clinic Pilot'}
              </button>
            </div>
          </div>
        </div>
      </section>
    `;

    // Branch switch buttons in comparison table
    container.querySelectorAll('button[data-switch-branch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeBranchId = btn.dataset.switchBranch;
        ui.queueDoctorFilter = 'all';
        ui.aptDoctorFilter = 'all';
        saveState();
        renderApp();
        showToast(`Switched active clinic to ${getActiveBranch().name}`, 'success');
      });
    });

    // Pilot CTA triggers
    ['card-launch-pilot-btn', 'card-network-pilot-btn', 'roi-launch-pilot-btn', 'edit-pilot-banner-btn'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', openPilotModal);
    });

    document.getElementById('card-select-sub-btn').addEventListener('click', () => {
      document.getElementById('roi-calculator-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // ROI Currency toggle
    container.querySelectorAll('button[data-roi-currency]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.currency = btn.dataset.roiCurrency;
        saveState();
        renderApp();
      });
    });

    // Reactive ROI sliders
    const updateRoiDom = () => {
      const r = calculateRoi();
      document.getElementById('roi-clinics-val').textContent = String(r.clinics);
      document.getElementById('roi-doctors-val').textContent = String(r.doctorsPerClinic);
      document.getElementById('roi-doctors-hint').textContent = `Unlimited doctors included on per-clinic subscription (${r.clinics * r.doctorsPerClinic} total doctors)`;
      document.getElementById('roi-noshows-val').textContent = String(r.recoveredPerWeek);
      document.getElementById('roi-visits-hint').textContent = `50 operating weeks/yr = ${r.annualVisitsRecovered.toLocaleString('en-IN')} recovered visits/year`;
      document.getElementById('roi-fee-val').textContent = formatMoney(r.avgFeeInr);
      document.getElementById('roi-rec-tier').textContent = r.recommendedTier;
      document.getElementById('roi-net-gain').textContent = formatMoney(r.netAnnualBenefitInr);
      document.getElementById('roi-rev-rec').textContent = formatMoney(r.annualRevenueRecoveredInr);
      document.getElementById('roi-sub-cost').textContent = formatMoney(r.annualSubCostInr);
      document.getElementById('roi-eff-rate').textContent = formatMoney(r.effectiveMonthlyPerClinic);
      document.getElementById('roi-multiple').textContent = `${r.roiMultiple.toFixed(1)}×`;
      document.getElementById('roi-payback').textContent = `${r.paybackWeeks.toFixed(1)} weeks`;
      document.getElementById('roi-discount-note').textContent = r.discountRule
        ? `Includes ${r.discountRule.label}.`
        : `Start with 1 clinic pilot at ${formatMoney(COMMERCIAL.pilotPriceInr)} for 4 weeks.`;
    };

    const bindSlider = (id, key) => {
      document.getElementById(id).addEventListener('input', (e) => {
        state.roiInputs[key] = parseInt(e.target.value, 10);
        saveState();
        updateRoiDom();
      });
    };

    bindSlider('roi-clinics', 'clinics');
    bindSlider('roi-doctors', 'doctorsPerClinic');
    bindSlider('roi-noshows', 'noShowsRecoveredPerWeek');
    bindSlider('roi-fee', 'avgConsultFeeInr');
  }

  function openPilotModal() {
    const existing = state.pilotRequest || {
      clinicName: '',
      contactName: '',
      email: '',
      phone: '+91 ',
      city: 'Bengaluru',
      branchCount: state.roiInputs.clinics || 1,
      startDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      notes: ''
    };

    openModal({
      title: 'Launch 4-Week Clinic Pilot',
      subtitle: `${formatMoney(COMMERCIAL.pilotPriceInr)} flat for 4 weeks · WhatsApp booking & admin intake setup (then ${formatMoney(COMMERCIAL.monthlyPerClinicInr)}/clinic/mo)`,
      html: `
        <form id="pilot-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label" for="pf-clinic">Clinic / Healthcare Group Name *</label>
            <input id="pf-clinic" class="input" type="text" required placeholder="e.g., Shanti Care Clinics" value="${esc(existing.clinicName)}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="pf-contact">Contact Person *</label>
            <input id="pf-contact" class="input" type="text" required placeholder="e.g., Dr. Madhavi Rao" value="${esc(existing.contactName)}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="pf-city">Primary City *</label>
            <input id="pf-city" class="input" type="text" required placeholder="Bengaluru" value="${esc(existing.city)}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="pf-email">Work Email *</label>
            <input id="pf-email" class="input" type="email" required placeholder="ops@clinicname.in" value="${esc(existing.email)}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="pf-phone">WhatsApp / Phone *</label>
            <input id="pf-phone" class="input mono" type="tel" required value="${esc(existing.phone)}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="pf-branches">Number of Branches</label>
            <input id="pf-branches" class="input mono" type="number" min="1" max="50" value="${esc(existing.branchCount)}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="pf-date">Preferred Start Date</label>
            <input id="pf-date" class="input mono" type="date" value="${esc(existing.startDate)}" />
          </div>
          <div class="form-field full">
            <label class="form-label" for="pf-notes">Onboarding Notes (Optional)</label>
            <textarea id="pf-notes" class="textarea" placeholder="Current EMR, daily footfall, corporate tie-up requirements…">${esc(existing.notes)}</textarea>
          </div>
          <div class="modal-actions form-field full" style="grid-column: 1 / -1;">
            ${state.pilotRequest ? `<button type="button" class="btn btn-danger-outline" id="pf-clear" style="margin-right: auto;">Clear Request</button>` : ''}
            <button type="button" class="btn btn-secondary" id="pf-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary">${state.pilotRequest ? 'Update Pilot Request' : 'Confirm Pilot Setup'}</button>
          </div>
        </form>
      `,
      onMount(bodyEl) {
        bodyEl.querySelector('#pf-cancel').addEventListener('click', closeModal);
        const clearBtn = bodyEl.querySelector('#pf-clear');
        if (clearBtn) {
          clearBtn.addEventListener('click', () => {
            state.pilotRequest = null;
            saveState();
            closeModal();
            renderApp();
            showToast('Pilot request cleared');
          });
        }
        bodyEl.querySelector('#pilot-form').addEventListener('submit', (e) => {
          e.preventDefault();
          state.pilotRequest = {
            clinicName: bodyEl.querySelector('#pf-clinic').value.trim(),
            contactName: bodyEl.querySelector('#pf-contact').value.trim(),
            city: bodyEl.querySelector('#pf-city').value.trim(),
            email: bodyEl.querySelector('#pf-email').value.trim(),
            phone: bodyEl.querySelector('#pf-phone').value.trim(),
            branchCount: parseInt(bodyEl.querySelector('#pf-branches').value, 10) || 1,
            startDate: bodyEl.querySelector('#pf-date').value,
            notes: bodyEl.querySelector('#pf-notes').value.trim(),
            submittedAt: new Date().toISOString()
          };
          saveState();
          closeModal();
          renderApp();
          showToast(`Pilot scheduled for ${state.pilotRequest.clinicName}!`, 'success');
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     Export Queue CSV & Reset Demo Data
     ------------------------------------------------------------------------ */
  function csvCell(val) {
    const str = String(val == null ? '' : val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportActiveQueueCsv() {
    const branch = getActiveBranch();
    const items = state.queue.filter((q) => q.branchId === branch.id);
    const headers = [
      'Branch Code',
      'Branch',
      'Token',
      'Patient Name',
      'Age',
      'Gender',
      'Phone',
      'Visit Reason',
      'Routing Priority (Staff-Reviewed)',
      'Doctor',
      'Specialty',
      'Scheduled Time',
      'Check-in Time',
      'Status',
      'Risk',
      'Source',
      'Follow-up Sent',
      'Notes'
    ];

    const lines = [headers.map(csvCell).join(',')];
    items.forEach((item) => {
      const doc = getDoctorById(item.doctorId);
      lines.push([
        branch.code,
        branch.name,
        item.token,
        item.patientName,
        item.age,
        item.gender,
        item.phone,
        item.complaint,
        formatTierLabel(item.triageTier),
        doc.name,
        doc.specialty,
        item.scheduledTime,
        item.checkInTime,
        formatStatusLabel(item.status),
        item.risk,
        item.source,
        item.followUpSent ? 'Yes' : 'No',
        item.notes || ''
      ].map(csvCell).join(','));
    });

    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateSlug = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `mediqo-queue-${branch.id}-${dateSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    showToast(`Exported ${items.length} queue rows for ${branch.name}`, 'success');
  }

  function openResetConfirmModal() {
    openModal({
      title: 'Reset Demo Data',
      subtitle: 'Restore initial queues, appointments, reminder rules, logs, and pilot request.',
      html: `
        <p class="text-sm muted">This clears your local browser changes saved under <span class="mono">${esc(STORAGE_KEY)}</span> and loads fresh sample clinic data for all 3 Bengaluru branches.</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="reset-cancel-btn">Cancel</button>
          <button type="button" class="btn btn-danger-outline" id="reset-confirm-btn">Reset Everything</button>
        </div>
      `,
      onMount(bodyEl) {
        bodyEl.querySelector('#reset-cancel-btn').addEventListener('click', closeModal);
        bodyEl.querySelector('#reset-confirm-btn').addEventListener('click', () => {
          localStorage.removeItem(STORAGE_KEY);
          state = DATA.createInitialState();
          ui.queueDoctorFilter = 'all';
          ui.queueStatusFilter = 'all';
          ui.queueSearch = '';
          ui.aptDoctorFilter = 'all';
          ui.aptStatusFilter = 'all';
          saveState();
          closeModal();
          renderApp();
          showToast('Demo data restored to initial state', 'success');
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap Event Listeners
     ------------------------------------------------------------------------ */
  function init() {
    initBranchSelect();

    // Restore route from hash if present
    const hashView = window.location.hash.replace('#', '').trim();
    if (['queue', 'triage', 'appointments', 'reminders', 'pricing'].includes(hashView)) {
      state.activeView = hashView;
    }

    // Sidebar nav items
    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.view));
    });

    document.getElementById('brand-home-link').addEventListener('click', (e) => {
      e.preventDefault();
      navigate('queue');
    });

    document.getElementById('topbar-pilot-btn').addEventListener('click', () => navigate('pricing'));
    document.getElementById('sidebar-plan-summary').addEventListener('click', () => navigate('pricing'));
    document.getElementById('export-csv-btn').addEventListener('click', exportActiveQueueCsv);
    document.getElementById('reset-demo-btn').addEventListener('click', openResetConfirmModal);

    // Mobile drawer toggle
    document.getElementById('mobile-nav-toggle').addEventListener('click', () => {
      const isOpen = document.getElementById('sidebar-nav').classList.contains('open');
      if (isOpen) closeMobileDrawer();
      else openMobileDrawer();
    });
    document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileDrawer);

    // Modal close events
    document.getElementById('modal-close-btn').addEventListener('click', closeModal);
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!document.getElementById('modal-overlay').hidden) {
          closeModal();
        } else {
          closeMobileDrawer();
        }
      }
    });

    renderApp();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
