"use client";

import { useState } from "react";

type IconName =
  | "grid" | "calendar" | "bed" | "users" | "utensils" | "staff"
  | "report" | "settings" | "bell" | "search" | "plus" | "arrow"
  | "door" | "check" | "clock" | "chevron";

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    bed: <><path d="M3 18v-7M21 18v-5a2 2 0 0 0-2-2H9v7"/><path d="M3 18h18M7 11V7h5a3 3 0 0 1 3 3v1"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    utensils: <><path d="M3 2v7a3 3 0 0 0 6 0V2M6 2v20M21 2v20M21 2c-4 3-4 8 0 10"/></>,
    staff: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/><path d="M17 11l2 2 3-3"/></>,
    report: <><path d="M3 3v18h18"/><path d="M7 16v-4M12 16V8M17 16v-7"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06-1.42 1.42-.06-.06A1.65 1.65 0 0 0 16.5 18a1.65 1.65 0 0 0-1 .6V21h-2v-2.4a1.65 1.65 0 0 0-1-.6 1.65 1.65 0 0 0-1.82.33l-.06.06-1.42-1.42.06-.06A1.65 1.65 0 0 0 9 15.5a1.65 1.65 0 0 0-.6-1H6v-2h2.4a1.65 1.65 0 0 0 .6-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06 1.42-1.42.06.06A1.65 1.65 0 0 0 12 7a1.65 1.65 0 0 0 1-.6V4h2v2.4a1.65 1.65 0 0 0 1 .6 1.65 1.65 0 0 0 1.82-.33l.06-.06 1.42 1.42-.06.06A1.65 1.65 0 0 0 18.6 10a1.65 1.65 0 0 0 .6 1H22v2h-2.4a1.65 1.65 0 0 0-.6 1z"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    arrow: <path d="M5 12h14M13 6l6 6-6 6"/>,
    door: <><path d="M5 21V3h14v18M9 21V7h6v14M14 12h.01"/></>,
    check: <path d="M20 6L9 17l-5-5"/>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    chevron: <path d="M9 18l6-6-6-6"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

const navItems: { label: string; icon: IconName; badge?: string }[] = [
  { label: "Overview", icon: "grid" },
  { label: "Reservations", icon: "calendar", badge: "12" },
  { label: "Rooms", icon: "bed" },
  { label: "Guests", icon: "users" },
  { label: "Restaurant", icon: "utensils" },
  { label: "Staff", icon: "staff" },
  { label: "Reports", icon: "report" },
];

const moduleRows: Record<string, { name: string; detail: string; meta: string; status: string }[]> = {
  Reservations: [
    { name: "Sofia Martinez", detail: "Deluxe Suite · 204", meta: "Dec 9–12 · 3 nights", status: "Confirmed" },
    { name: "James Wilson", detail: "Ocean View · 318", meta: "Dec 9–11 · 2 nights", status: "Arriving" },
    { name: "Emma Anderson", detail: "Classic King · 112", meta: "Dec 10–13 · 3 nights", status: "Confirmed" },
  ],
  Rooms: [
    { name: "204 · Deluxe Suite", detail: "Floor 2", meta: "Sofia Martinez", status: "Occupied" },
    { name: "318 · Ocean View", detail: "Floor 3", meta: "Expected 4:00 PM", status: "Clean" },
    { name: "112 · Classic King", detail: "Floor 1", meta: "Checkout complete", status: "Dirty" },
  ],
  Guests: [
    { name: "Sofia Martinez", detail: "VIP · Marriott Rewards", meta: "sofia@example.com", status: "In-house" },
    { name: "James Wilson", detail: "Gold loyalty", meta: "+1 555 0182", status: "Arriving" },
    { name: "Emma Anderson", detail: "Standard", meta: "emma@example.com", status: "Expected" },
  ],
  Restaurant: [
    { name: "Table 14", detail: "Dining room · 6 seats", meta: "7:30 PM", status: "Reserved" },
    { name: "Table 08", detail: "Terrace · 4 seats", meta: "8:00 PM", status: "Available" },
    { name: "Private Salon", detail: "Private dining · 12 seats", meta: "8:30 PM", status: "Reserved" },
  ],
  Staff: [
    { name: "Alex Morgan", detail: "General Manager", meta: "Operations", status: "On duty" },
    { name: "Priya Shah", detail: "Front Office Lead", meta: "Reception", status: "On duty" },
    { name: "Marco Ruiz", detail: "Executive Chef", meta: "Restaurant", status: "Off duty" },
  ],
  Reports: [
    { name: "Daily performance", detail: "December 9, 2026", meta: "Occupancy and revenue", status: "Ready" },
    { name: "Weekly occupancy", detail: "December 7–13", meta: "Forecast report", status: "Ready" },
    { name: "Guest ledger", detail: "November 2026", meta: "Accounts summary", status: "Draft" },
  ],
};

export default function Home() {
  const [activeNav, setActiveNav] = useState("Overview");
  const [property, setProperty] = useState("Grand Horizon");
  const [range, setRange] = useState("This week");

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">H</div>
          <div><strong>Horizon</strong><span>Hospitality</span></div>
        </div>

        <nav className="nav-list" aria-label="Main navigation">
          <p className="nav-label">Workspace</p>
          {navItems.map((item) => (
            <button
              key={item.label}
              className={`nav-item ${activeNav === item.label ? "active" : ""}`}
              onClick={() => setActiveNav(item.label)}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {item.badge && <b className="nav-badge">{item.badge}</b>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button className="nav-item"><Icon name="settings" /><span>Settings</span></button>
          <div className="profile">
            <div className="avatar">AM</div>
            <div className="profile-copy"><strong>Alex Morgan</strong><span>General Manager</span></div>
            <button className="icon-button small" aria-label="Open profile menu">•••</button>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="search-box">
            <Icon name="search" size={17} />
            <input aria-label="Search" placeholder="Search guests, rooms, reservations..." />
            <kbd>⌘ K</kbd>
          </div>
          <div className="topbar-actions">
            <button className="icon-button" aria-label="Notifications"><Icon name="bell" /><span className="notification-dot" /></button>
            <button className="new-reservation" onClick={() => setActiveNav("Reservations")}><Icon name="plus" size={16} /> New reservation</button>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">Wednesday, 9 December</p>
              <h1>{activeNav === "Overview" ? "Good morning, Alex" : activeNav}</h1>
            </div>
            <select value={property} onChange={(event) => setProperty(event.target.value)} aria-label="Property">
              <option>Grand Horizon</option>
              <option>The Palm House</option>
              <option>Harbour &amp; Key</option>
            </select>
          </div>

          {activeNav !== "Overview" ? (
            <section className="module-panel">
              <div className="module-toolbar">
                <div>
                  <h2>{activeNav}</h2>
                  <p>{moduleRows[activeNav]?.length ?? 0} records · {property}</p>
                </div>
                <button className="new-reservation"><Icon name="plus" size={16} /> Add {activeNav === "Reservations" ? "reservation" : activeNav === "Rooms" ? "room" : activeNav.slice(0, -1).toLowerCase()}</button>
              </div>
              <div className="module-table">
                <div className="module-table-head"><span>Name</span><span>Details</span><span>Schedule / context</span><span>Status</span></div>
                {(moduleRows[activeNav] ?? []).map((row) => (
                  <button className="module-row" key={row.name}>
                    <strong>{row.name}</strong>
                    <span>{row.detail}</span>
                    <span>{row.meta}</span>
                    <b className="status confirmed">{row.status}</b>
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <>
              <section className="stats-grid">
                <article className="stat-card">
                  <div className="stat-label"><span className="stat-icon teal"><Icon name="door" /></span><span>Occupancy</span></div>
                  <div className="stat-value-row"><strong>86.4%</strong><span className="trend up">↗ 4.2%</span></div>
                  <p>148 of 172 rooms occupied</p>
                  <div className="progress"><span style={{ width: "86%" }} /></div>
                </article>
                <article className="stat-card">
                  <div className="stat-label"><span className="stat-icon green"><Icon name="calendar" /></span><span>Arrivals today</span></div>
                  <div className="stat-value-row"><strong>24</strong><span className="trend up">↗ 8.6%</span></div>
                  <p><b>8</b> checked in · <b>16</b> expected</p>
                </article>
                <article className="stat-card">
                  <div className="stat-label"><span className="stat-icon purple"><Icon name="users" /></span><span>In-house guests</span></div>
                  <div className="stat-value-row"><strong>312</strong><span className="trend neutral">+12</span></div>
                  <p>Across 148 rooms</p>
                </article>
                <article className="stat-card">
                  <div className="stat-label"><span className="stat-icon orange"><Icon name="report" /></span><span>Revenue today</span></div>
                  <div className="stat-value-row"><strong>$38,420</strong><span className="trend up">↗ 6.1%</span></div>
                  <p>ADR <b>$259</b> · RevPAR <b>$224</b></p>
                </article>
              </section>

              <section className="dashboard-grid">
                <article className="panel occupancy-panel">
                  <div className="panel-header">
                    <div><h2>Occupancy</h2><p>Room occupancy performance</p></div>
                    <select value={range} onChange={(event) => setRange(event.target.value)} aria-label="Chart range">
                      <option>This week</option><option>This month</option><option>This quarter</option>
                    </select>
                  </div>
                  <div className="chart-summary"><strong>82.8%</strong><span className="trend up">↗ 5.4%</span><small>vs last week</small></div>
                  <div className="chart">
                    <div className="chart-lines"><span/><span/><span/><span/></div>
                    <svg viewBox="0 0 600 170" preserveAspectRatio="none" aria-label="Occupancy chart">
                      <defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2e9e8f" stopOpacity=".22"/><stop offset="100%" stopColor="#2e9e8f" stopOpacity="0"/></linearGradient></defs>
                      <path className="area" d="M0 134 C30 120 35 108 55 112 S90 94 110 102 S150 82 165 90 S205 62 220 76 S255 54 275 62 S315 40 330 48 S365 62 385 54 S425 32 440 38 S480 20 500 28 S545 10 600 18 L600 170 L0 170 Z"/>
                      <path className="line" d="M0 134 C30 120 35 108 55 112 S90 94 110 102 S150 82 165 90 S205 62 220 76 S255 54 275 62 S315 40 330 48 S365 62 385 54 S425 32 440 38 S480 20 500 28 S545 10 600 18"/>
                      <circle cx="600" cy="18" r="5" className="chart-dot"/>
                    </svg>
                    <div className="chart-labels"><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span></div>
                  </div>
                </article>

                <article className="panel reservations-panel">
                  <div className="panel-header">
                    <div><h2>Recent reservations</h2><p>Latest booking activity</p></div>
                    <button className="text-button" onClick={() => setActiveNav("Reservations")}>View all <Icon name="arrow" size={14}/></button>
                  </div>
                  <div className="reservation-list">
                    {[
                      ["SM","Sofia Martinez","Deluxe Suite · 204","Today, 2:30 PM","Confirmed","sm"],
                      ["JW","James Wilson","Ocean View · 318","Today, 4:00 PM","Arriving","jw"],
                      ["EA","Emma Anderson","Classic King · 112","Tomorrow, 11:30 AM","Confirmed","ea"],
                      ["DL","Daniel Lee","Executive · 401","Tomorrow, 3:15 PM","Pending","dl"],
                    ].map(([initials,name,room,time,status,cls]) => (
                      <button className="reservation-row" key={name}>
                        <span className={`guest-avatar ${cls}`}>{initials}</span>
                        <span className="guest-info"><strong>{name}</strong><small>{room}</small></span>
                        <span className="arrival-time"><strong>{time}</strong><small>Arrival</small></span>
                        <span className={`status ${status.toLowerCase()}`}>{status}</span>
                        <Icon name="chevron" size={15}/>
                      </button>
                    ))}
                  </div>
                </article>
              </section>

              <section className="bottom-grid">
                <article className="panel">
                  <div className="panel-header"><div><h2>Housekeeping</h2><p>Today&apos;s room status</p></div><button className="text-button" onClick={() => setActiveNav("Rooms")}>View rooms <Icon name="arrow" size={14}/></button></div>
                  <div className="housekeeping">
                    <div className="house-status"><span className="status-ring clean"><b>128</b></span><strong>Clean</strong><small>74.4%</small></div>
                    <div className="house-status"><span className="status-ring dirty"><b>18</b></span><strong>Dirty</strong><small>10.5%</small></div>
                    <div className="house-status"><span className="status-ring progress"><b>14</b></span><strong>In progress</strong><small>8.1%</small></div>
                    <div className="house-status"><span className="status-ring inspection"><b>12</b></span><strong>Inspection</strong><small>7.0%</small></div>
                  </div>
                </article>

                <article className="panel dining-panel">
                  <div className="panel-header"><div><h2>Restaurant</h2><p>Today&apos;s covers &amp; reservations</p></div><button className="text-button" onClick={() => setActiveNav("Restaurant")}>View details <Icon name="arrow" size={14}/></button></div>
                  <div className="dining-stats">
                    <div><span className="dining-icon"><Icon name="utensils"/></span><p><strong>186</strong><small>Expected covers</small></p></div>
                    <div><span className="dining-icon gold"><Icon name="clock"/></span><p><strong>42</strong><small>Reservations</small></p></div>
                  </div>
                  <div className="next-table"><span><b>Next seating</b><small>Table 14 · 6 guests</small></span><strong>7:30 PM</strong></div>
                </article>
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
