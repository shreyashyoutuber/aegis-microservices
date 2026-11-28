import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  Clock3,
  LayoutDashboard,
  MapPin,
  Menu,
  Search,
  Settings,
  Shield,
  Users,
  Truck,
  X,
  ArrowUpRight,
  Radio,
  Siren,
  Plus,
  RefreshCw,
} from "lucide-react";

import {
  getIncidents,
  createIncident as createIncidentApi,
  updateIncidentStatus as updateIncidentStatusApi,
} from "./api/incidents";
import {
  getResources,
  createResource,
  updateResourceStatus,
  deleteResource,
} from "./api/resources";
import {
  getDispatches,
  createDispatch,
  updateDispatchStatus,
} from "./api/dispatch";
import { login, register } from "./api/auth";

const navigation = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Incidents", icon: AlertTriangle },
  { label: "Resources", icon: Truck },
  { label: "Response Teams", icon: Users },
];

const INCIDENT_TYPES = [
  { value: "ACCIDENT", label: "Traffic / Road Accident", severity: "Critical" },
  { value: "MEDICAL", label: "Medical Emergency", severity: "High" },
  { value: "FIRE", label: "Fire", severity: "Critical" },
  { value: "FLOOD", label: "Flood", severity: "High" },
  { value: "EARTHQUAKE", label: "Earthquake", severity: "Critical" },
  { value: "OTHER", label: "Other Emergency", severity: "Medium" },
];

const INCIDENT_STATUSES = [
  { value: "REPORTED", label: "Reported" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
];

function formatStatus(status) {
  const statusItem = INCIDENT_STATUSES.find((item) => item.value === status);
  return statusItem?.label || status || "Unknown";
}

function getSeverity(type) {
  const incidentType = INCIDENT_TYPES.find((item) => item.value === type);
  return incidentType?.severity || "Medium";
}

function getIncidentTime(createdAt) {
  if (!createdAt) return "Recently";

  const created = new Date(createdAt);

  if (Number.isNaN(created.getTime())) {
    return "Recently";
  }

  const difference = Math.max(0, Date.now() - created.getTime());
  const minutes = Math.floor(difference / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) return `${hours} hr ago`;

  const days = Math.floor(hours / 24);

  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;

  return created.toLocaleDateString();
}

function mapBackendIncident(item) {
  const numericId = item.id;

  return {
    // Preserve the numeric ID because the backend expects it in API paths.
    backendId: numericId,
    id: `INC-${numericId}`,
    title: item.title || "Untitled incident",
    description: item.description || "",
    location: item.location || "Location not provided",
    type: item.type || "OTHER",
    severity: getSeverity(item.type),
    status: item.status || "REPORTED",
    time: getIncidentTime(item.createdAt),
    reportedBy: item.reportedBy || "Unknown",
    createdAt: item.createdAt || null,
  };
}

function StatCard({ title, value, subtitle, icon: Icon, color, trend }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <div className={`stat-icon ${color}`}>
          <Icon size={21} />
        </div>
        <span className="stat-trend">{trend}</span>
      </div>
      <p className="stat-title">{title}</p>
      <h2 className="stat-value">{value}</h2>
      <p className="stat-subtitle">{subtitle}</p>
    </div>
  );
}

function App() {
  const [activePage, setActivePage] = useState("Overview");
  const [incidents, setIncidents] = useState([]);
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("All");
  const [showNotifications, setShowNotifications] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newType, setNewType] = useState("ACCIDENT");

  const [resources, setResources] = useState([]);
  const [dispatches, setDispatches] = useState([]);
  const [resourceName, setResourceName] = useState("");
  const [resourceType, setResourceType] = useState("AMBULANCE");
  const [resourceLocation, setResourceLocation] = useState("");
  const [resourceContact, setResourceContact] = useState("");
  const [dispatchIncidentId, setDispatchIncidentId] = useState("");
  const [dispatchResourceId, setDispatchResourceId] = useState("");
  const [dispatchNotes, setDispatchNotes] = useState("");
  const [authUsername, setAuthUsername] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authRole, setAuthRole] = useState("OFFICIAL");
  const [authenticatedUser, setAuthenticatedUser] = useState(
    localStorage.getItem("username") || ""
  );

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [backendConnected, setBackendConnected] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getIncidents();

      if (!Array.isArray(data)) {
        throw new Error("The incidents API returned an unexpected response.");
      }

      setIncidents(data.map(mapBackendIncident));
      setBackendConnected(true);
    } catch (err) {
      setBackendConnected(false);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not connect to the incident service."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  const loadOperations = useCallback(async () => {
    try {
      const [resourceData, dispatchData] = await Promise.all([
        getResources(),
        getDispatches(),
      ]);
      setResources(Array.isArray(resourceData) ? resourceData : []);
      setDispatches(Array.isArray(dispatchData) ? dispatchData : []);
      setBackendConnected(true);
    } catch (err) {
      setBackendConnected(false);
    }
  }, []);

  useEffect(() => {
    loadOperations();
  }, [loadOperations]);

  const activeIncidents = incidents.filter(
    (incident) =>
      incident.status !== "RESOLVED" && incident.status !== "CLOSED"
  ).length;

  const criticalIncidents = incidents.filter(
    (incident) =>
      incident.severity === "Critical" &&
      incident.status !== "RESOLVED" &&
      incident.status !== "CLOSED"
  ).length;

  const resolvedIncidents = incidents.filter(
    (incident) =>
      incident.status === "RESOLVED" || incident.status === "CLOSED"
  ).length;

  const filteredIncidents = incidents.filter((incident) => {
    const query = search.toLowerCase();

    const matchesSearch =
      incident.title.toLowerCase().includes(query) ||
      incident.location.toLowerCase().includes(query) ||
      incident.id.toLowerCase().includes(query) ||
      incident.type.toLowerCase().includes(query);

    const matchesSeverity =
      severityFilter === "All" || incident.severity === severityFilter;

    return matchesSearch && matchesSeverity;
  });

  async function createIncident(event) {
    event.preventDefault();

    if (!newTitle.trim() || !newLocation.trim()) {
      setError("Please enter an incident title and location.");
      return;
    }

    setCreating(true);
    setError("");
    setNotice("");

    try {
      const created = await createIncidentApi({
        title: newTitle.trim(),
        description: newDescription.trim(),
        type: newType,
        location: newLocation.trim(),
        reportedBy: "System Operator",
      });

      // Reload from the backend so the UI reflects the persisted record.
      await loadIncidents();

      // If the POST succeeded but the refresh failed, still display its result.
      if (created?.id !== undefined) {
        setIncidents((previous) => {
          const alreadyExists = previous.some(
            (incident) => String(incident.backendId) === String(created.id)
          );

          if (alreadyExists) return previous;

          return [mapBackendIncident(created), ...previous];
        });
      }

      setNewTitle("");
      setNewLocation("");
      setNewDescription("");
      setNewType("ACCIDENT");
      setShowCreateForm(false);
      setActivePage("Incidents");
      setNotice("Incident created successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not create the incident."
      );
    } finally {
      setCreating(false);
    }
  }

  async function updateStatus(backendId, status) {
    if (backendId === null || backendId === undefined) {
      setError("This incident does not have a valid backend ID.");
      return;
    }

    setUpdatingId(backendId);
    setError("");
    setNotice("");

    try {
      const updated = await updateIncidentStatusApi(backendId, status);

      if (updated && updated.id !== undefined) {
        setIncidents((previous) =>
          previous.map((incident) =>
            String(incident.backendId) === String(backendId)
              ? mapBackendIncident(updated)
              : incident
          )
        );
      } else {
        // The API may return no body; refresh to obtain the persisted status.
        await loadIncidents();
      }

      setNotice(`Incident status updated to ${formatStatus(status)}.`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not update the incident status."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleCreateResource(event) {
    event.preventDefault();
    if (!resourceName.trim() || !resourceLocation.trim()) {
      setError("Resource name and location are required.");
      return;
    }
    try {
      await createResource({
        name: resourceName.trim(),
        type: resourceType,
        location: resourceLocation.trim(),
        contactInfo: resourceContact.trim(),
      });
      await loadOperations();
      setResourceName("");
      setResourceLocation("");
      setResourceContact("");
      setNotice("Resource created successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Could not create resource."
      );
    }
  }

  async function handleResourceStatus(id, status) {
    try {
      await updateResourceStatus(id, status);
      await loadOperations();
      setNotice(`Resource status updated to ${status}.`);
    } catch (err) {
      setError(
        err.response?.data?.error || err.message || "Could not update resource."
      );
    }
  }

  async function handleDeleteResource(id) {
    try {
      await deleteResource(id);
      await loadOperations();
      setNotice("Resource deleted successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Could not delete resource."
      );
    }
  }

  async function handleCreateDispatch(event) {
    event.preventDefault();
    if (!dispatchIncidentId || !dispatchResourceId) {
      setError("Select both an incident and a resource.");
      return;
    }
    try {
      await createDispatch({
        incidentId: Number(dispatchIncidentId),
        resourceId: Number(dispatchResourceId),
        notes: dispatchNotes.trim(),
      });
      await loadOperations();
      await loadIncidents();
      setDispatchIncidentId("");
      setDispatchResourceId("");
      setDispatchNotes("");
      setNotice("Dispatch created successfully.");
    } catch (err) {
      setError(
        err.response?.data?.error || err.message || "Could not create dispatch."
      );
    }
  }

  async function handleDispatchStatus(id, status) {
    try {
      await updateDispatchStatus(id, status);
      await loadOperations();
      setNotice(`Dispatch status updated to ${status}.`);
    } catch (err) {
      setError(
        err.response?.data?.error || err.message || "Could not update dispatch."
      );
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    try {
      const data = await login(authUsername, authPassword);
      localStorage.setItem("token", data.token);
      localStorage.setItem("username", data.username);
      setAuthenticatedUser(data.username);
      setAuthPassword("");
      setNotice(`Signed in as ${data.username}.`);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Login failed.");
    }
  }

  async function handleRegister(event) {
    event.preventDefault();
    try {
      await register(authUsername, authPassword, authRole);
      setAuthPassword("");
      setNotice("Account registered successfully. You can now sign in.");
    } catch (err) {
      setError(err.response?.data || err.message || "Registration failed.");
    }
  }

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    setAuthenticatedUser("");
    setNotice("Signed out.");
  }

  const closeCreateForm = () => {
    if (creating) return;

    setShowCreateForm(false);
    setError("");
  };

  function requireAuthentication(actionName) {
    const token = localStorage.getItem("token");

    if (!token) {
      setError(`Sign in before ${actionName}. Open Settings to login or register.`);
      setActivePage("Settings");
      return false;
    }

    return true;
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Shield size={25} strokeWidth={2.2} />
          </div>

          <div>
            <h1>
              AEGIS<span>.</span>
            </h1>
            <p>EMERGENCY OPERATIONS</p>
          </div>

          <button
            className="mobile-close"
            onClick={() => setMobileMenu(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-item ${
                activePage === label ? "nav-active" : ""
              }`}
              onClick={() => {
                setActivePage(label);
                setMobileMenu(false);
              }}
            >
              <Icon size={19} />
              <span>{label}</span>

              {label === "Incidents" && activeIncidents > 0 && (
                <span className="nav-count">{activeIncidents}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-divider" />

        <div className="workspace-label">SYSTEM</div>

        <button
          className={`nav-item ${
            activePage === "Activity Logs" ? "nav-active" : ""
          }`}
          onClick={() => {
            setActivePage("Activity Logs");
            setMobileMenu(false);
          }}
        >
          <Activity size={19} />
          <span>Activity Logs</span>
        </button>

        <button
          className={`nav-item ${
            activePage === "Settings" ? "nav-active" : ""
          }`}
          onClick={() => {
            setActivePage("Settings");
            setMobileMenu(false);
          }}
        >
          <Settings size={19} />
          <span>Settings</span>
        </button>

        <div className="sidebar-spacer" />

        <div className="system-status">
          <div className="system-status-top">
            <span
              className="status-dot"
              style={{
                backgroundColor: backendConnected ? "#22c55e" : "#f59e0b",
              }}
            />
            <span>System status</span>
            <span className="operational">
              {backendConnected ? "Connected" : loading ? "Checking" : "Offline"}
            </span>
          </div>
          <p>
            {backendConnected
              ? "Connected to MySQL-backed APIs"
              : "Spring Boot API connection"}
          </p>
        </div>

        <div className="sidebar-profile">
          <div className="profile-avatar">
            {(authenticatedUser || "SO").slice(0, 2).toUpperCase()}
          </div>
          <div className="profile-info">
            <strong>{authenticatedUser || "System Operator"}</strong>
            <span>
              {authenticatedUser
                ? "Authenticated user"
                : "Operations team"}
            </span>
          </div>
          <ChevronDown size={17} className="profile-chevron" />
        </div>
      </aside>

      {mobileMenu && (
        <button
          className="mobile-overlay"
          onClick={() => setMobileMenu(false)}
          aria-label="Close navigation"
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="menu-toggle"
              onClick={() => setMobileMenu(true)}
              aria-label="Open navigation"
            >
              <Menu size={22} />
            </button>

            <div className="breadcrumb">
              <span>Workspace</span>
              <span className="breadcrumb-slash">/</span>
              <strong>{activePage}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <div className="live-indicator">
              <span
                className="status-dot"
                style={{
                  backgroundColor: backendConnected ? "#22c55e" : "#f59e0b",
                }}
              />
              {backendConnected ? "API CONNECTED" : "API STATUS"}
            </div>

            <button
              className="icon-button notification-button"
              onClick={() => setShowNotifications(!showNotifications)}
              aria-label="Notifications"
            >
              <Bell size={19} />
              {error && <span className="notification-dot" />}
            </button>

            <div className="topbar-divider" />

            <div className="topbar-user">
              <div className="profile-avatar small-avatar">SR</div>
              <div className="topbar-user-info">
                <strong>Operator</strong>
                <span>Administrator</span>
              </div>
            </div>
          </div>

          {showNotifications && (
            <div className="notification-popover">
              <div className="popover-heading">
                <strong>System notifications</strong>
                <button
                  onClick={() => setShowNotifications(false)}
                  aria-label="Close notifications"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="notification-entry">
                {backendConnected ? (
                  <CheckCircle2 size={19} />
                ) : (
                  <AlertTriangle size={19} />
                )}
                <div>
                  <strong>
                    {backendConnected
                      ? "Incident API connected"
                      : "Incident API connection"}
                  </strong>
                  <p>
                    {backendConnected
                      ? "Incident records are loaded from your backend."
                      : "Check that the API Gateway and incident service are running."}
                  </p>
                </div>
              </div>

              {error && (
                <div className="notification-entry">
                  <AlertCircle size={19} />
                  <div>
                    <strong>Latest error</strong>
                    <p>{error}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="eyebrow-line" />
                EMERGENCY OPERATIONS CENTER
              </div>

              <h1>
                {activePage === "Overview" ? "Command Center" : activePage}
              </h1>

              <p className="page-description">
                Monitor incidents, coordinate resources, and manage emergency
                response.
              </p>
            </div>

            <button
              className="primary-button"
              onClick={() => {
                setError("");
                setNotice("");
                setShowCreateForm(true);
              }}
            >
              <Plus size={18} />
              <span>New incident</span>
            </button>
          </div>

          {(error || notice) && (
            <div
              role="status"
              style={{
                padding: "12px 16px",
                marginBottom: "16px",
                borderRadius: "10px",
                background: error ? "#fff1f2" : "#ecfdf5",
                color: error ? "#be123c" : "#047857",
                border: `1px solid ${error ? "#fecdd3" : "#a7f3d0"}`,
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: "12px",
              }}
            >
              <span>{error || notice}</span>
              <button
                onClick={() => {
                  setError("");
                  setNotice("");
                }}
                aria-label="Dismiss message"
                style={{
                  border: 0,
                  background: "transparent",
                  cursor: "pointer",
                  color: "inherit",
                }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {activePage === "Overview" && (
            <>
              <div className="welcome-banner">
                <div className="welcome-icon">
                  <Radio size={22} />
                </div>

                <div className="welcome-copy">
                  <strong>Emergency response overview</strong>
                  <p>
                    {backendConnected
                      ? "Incident information is loaded from your Spring Boot backend."
                      : loading
                        ? "Connecting to the incident service and loading records..."
                        : "The incident API could not be reached. Check the API Gateway and backend services."}
                  </p>
                </div>

                <div className="welcome-badge">
                  <span
                    className="status-dot"
                    style={{
                      backgroundColor: backendConnected ? "#22c55e" : "#f59e0b",
                    }}
                  />
                  {backendConnected
                    ? "BACKEND CONNECTED"
                    : loading
                      ? "CONNECTING"
                      : "CONNECTION ISSUE"}
                </div>
              </div>

              <section className="stats-grid">
                <StatCard
                  title="Total incidents"
                  value={incidents.length.toString().padStart(2, "0")}
                  subtitle="Records from backend"
                  icon={Activity}
                  color="blue"
                  trend="All records"
                />

                <StatCard
                  title="Active incidents"
                  value={activeIncidents.toString().padStart(2, "0")}
                  subtitle="Reported or in progress"
                  icon={AlertCircle}
                  color="orange"
                  trend="Needs review"
                />

                <StatCard
                  title="Critical incidents"
                  value={criticalIncidents.toString().padStart(2, "0")}
                  subtitle="Active high-priority incidents"
                  icon={Siren}
                  color="red"
                  trend="High priority"
                />

                <StatCard
                  title="Resolved incidents"
                  value={resolvedIncidents.toString().padStart(2, "0")}
                  subtitle="Resolved or closed"
                  icon={CheckCircle2}
                  color="green"
                  trend="Completed"
                />
              </section>

              <section className="overview-grid">
                <div className="panel incident-panel">
                  <div className="panel-header">
                    <div>
                      <h2>Recent incidents</h2>
                      <p>Latest incidents returned by the backend</p>
                    </div>

                    <button
                      className="text-button"
                      onClick={() => setActivePage("Incidents")}
                    >
                      View all <ArrowUpRight size={16} />
                    </button>
                  </div>

                  <div className="incident-list">
                    {loading && incidents.length === 0 ? (
                      <div className="empty-state">
                        Loading incidents...
                      </div>
                    ) : incidents.length === 0 ? (
                      <div className="empty-state">
                        {backendConnected
                          ? "No incidents have been reported yet."
                          : "No incident data is available."}
                      </div>
                    ) : (
                      incidents.slice(0, 4).map((incident) => (
                        <div className="incident-row" key={incident.backendId}>
                          <div
                            className={`incident-symbol ${incident.severity.toLowerCase()}`}
                          >
                            {incident.severity === "Critical" ? (
                              <Siren size={19} />
                            ) : incident.type === "MEDICAL" ? (
                              <Plus size={20} />
                            ) : (
                              <AlertTriangle size={19} />
                            )}
                          </div>

                          <div className="incident-main">
                            <strong>{incident.title}</strong>
                            <span>
                              <MapPin size={13} />
                              {incident.location}
                            </span>
                          </div>

                          <div className="incident-meta">
                            <span
                              className={`severity-badge ${incident.severity.toLowerCase()}`}
                            >
                              {incident.severity}
                            </span>
                            <span className="incident-time">
                              <Clock3 size={12} />
                              {incident.time}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <button
                    className="panel-footer-button"
                    onClick={() => setActivePage("Incidents")}
                  >
                    Open incident management <ArrowUpRight size={16} />
                  </button>
                </div>

                <div className="panel response-panel">
                  <div className="panel-header">
                    <div>
                      <h2>Response snapshot</h2>
                      <p>Current backend incident status</p>
                    </div>
                    <div className="panel-header-icon">
                      <Activity size={18} />
                    </div>
                  </div>

                  <div className="response-total">
                    <span>Incidents requiring follow-up</span>
                    <strong>{activeIncidents.toString().padStart(2, "0")}</strong>
                  </div>

                  <div className="response-progress">
                    <div className="progress-label">
                      <span>Resolved incidents</span>
                      <strong>
                        {incidents.length
                          ? Math.round(
                              (resolvedIncidents / incidents.length) * 100
                            )
                          : 0}
                        %
                      </strong>
                    </div>

                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${
                            incidents.length
                              ? (resolvedIncidents / incidents.length) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="response-divider" />

                  <div className="response-stat">
                    <div className="response-stat-icon orange-bg">
                      <AlertTriangle size={17} />
                    </div>
                    <div>
                      <strong>Active response</strong>
                      <span>Incidents awaiting resolution</span>
                    </div>
                    <b>{activeIncidents}</b>
                  </div>

                  <div className="response-stat">
                    <div className="response-stat-icon green-bg">
                      <CheckCircle2 size={17} />
                    </div>
                    <div>
                      <strong>Resolved</strong>
                      <span>Resolved or closed incidents</span>
                    </div>
                    <b>{resolvedIncidents}</b>
                  </div>

                  <div className="demo-note">
                    <AlertCircle size={15} />
                    <span>
                      This platform is not connected to live emergency services.
                    </span>
                  </div>
                </div>
              </section>

              <div className="bottom-grid">
                <div className="panel bottom-panel">
                  <div className="panel-header">
                    <div>
                      <h2>Incident distribution</h2>
                      <p>Estimated severity based on incident type</p>
                    </div>
                  </div>

                  <div className="distribution-list">
                    {["Critical", "High", "Medium", "Low"].map((severity) => {
                      const count = incidents.filter(
                        (incident) => incident.severity === severity
                      ).length;

                      const percent = incidents.length
                        ? (count / incidents.length) * 100
                        : 0;

                      return (
                        <div className="distribution-item" key={severity}>
                          <div className="distribution-label">
                            <span
                              className={`distribution-dot ${severity.toLowerCase()}`}
                            />
                            <span>{severity}</span>
                            <strong>{count}</strong>
                          </div>

                          <div className="distribution-track">
                            <div
                              className={`distribution-fill ${severity.toLowerCase()}`}
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="panel bottom-panel">
                  <div className="panel-header">
                    <div>
                      <h2>Operational priorities</h2>
                      <p>Suggested next steps</p>
                    </div>
                  </div>

                  <div className="priority-item">
                    <div className="priority-number">01</div>
                    <div>
                      <strong>Review critical incidents</strong>
                      <p>
                        Check the details and status of high-priority records.
                      </p>
                    </div>
                  </div>

                  <div className="priority-item">
                    <div className="priority-number">02</div>
                    <div>
                      <strong>Review resource availability</strong>
                      <p>
                        Connect resource data to assess response capacity.
                      </p>
                    </div>
                  </div>

                  <div className="priority-item">
                    <div className="priority-number">03</div>
                    <div>
                      <strong>Monitor service connectivity</strong>
                      <p>
                        Refresh the incident list to check the latest records.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {activePage === "Incidents" && (
            <section className="panel full-table-panel">
              <div className="panel-header table-heading">
                <div>
                  <h2>Incident management</h2>
                  <p>Search, review, and update backend incidents.</p>
                </div>

                <button
                  className="primary-button"
                  onClick={() => {
                    setError("");
                    setNotice("");
                    setShowCreateForm(true);
                  }}
                >
                  <Plus size={17} /> New incident
                </button>
              </div>

              <div className="table-toolbar">
                <div className="search-box">
                  <Search size={17} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search incidents or locations..."
                  />
                </div>

                <select
                  className="filter-select"
                  value={severityFilter}
                  onChange={(event) => setSeverityFilter(event.target.value)}
                  aria-label="Filter by severity"
                >
                  <option value="All">All severities</option>
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>

                <button
                  className="secondary-button"
                  onClick={loadIncidents}
                  disabled={loading}
                  title="Refresh incidents"
                >
                  <RefreshCw size={16} />
                  {loading ? "Loading..." : "Refresh"}
                </button>
              </div>

              <div className="table-scroll">
                <table className="incident-table">
                  <thead>
                    <tr>
                      <th>Incident</th>
                      <th>Location</th>
                      <th>Severity</th>
                      <th>Status</th>
                      <th>Reported</th>
                      <th>Update status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredIncidents.map((incident) => (
                      <tr key={incident.backendId}>
                        <td>
                          <div className="table-incident-name">
                            <strong>{incident.title}</strong>
                            <span>{incident.id}</span>
                          </div>
                        </td>

                        <td>
                          <span className="table-location">
                            <MapPin size={14} />
                            {incident.location}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`severity-badge ${incident.severity.toLowerCase()}`}
                          >
                            {incident.severity}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`status-badge ${incident.status.toLowerCase()}`}
                          >
                            <span />
                            {formatStatus(incident.status)}
                          </span>
                        </td>

                        <td className="table-time">{incident.time}</td>

                        <td>
                          <select
                            className="status-select"
                            value={incident.status}
                            disabled={
                              updatingId === incident.backendId || loading
                            }
                            onChange={(event) =>
                              updateStatus(
                                incident.backendId,
                                event.target.value
                              )
                            }
                            aria-label={`Update status for ${incident.id}`}
                          >
                            {INCIDENT_STATUSES.map((status) => (
                              <option
                                key={status.value}
                                value={status.value}
                              >
                                {status.label}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}

                    {loading && filteredIncidents.length === 0 && (
                      <tr>
                        <td colSpan="6" className="empty-state">
                          Loading incidents from the backend...
                        </td>
                      </tr>
                    )}

                    {!loading && filteredIncidents.length === 0 && (
                      <tr>
                        <td colSpan="6" className="empty-state">
                          {error
                            ? "Unable to load incidents. Check the connection and refresh."
                            : "No incidents match your search."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="table-footer">
                Showing {filteredIncidents.length} of {incidents.length} backend
                incidents
              </div>
            </section>
          )}

          {activePage === "Resources" && (
            <section className="panel">
              <div className="panel-header">
                <div><h2>Resource management</h2><p>Persistent rescue resources from MySQL</p></div>
              </div>
              <form onSubmit={handleCreateResource} className="incident-form" style={{ margin: "16px" }}>
                <label>Resource name<input value={resourceName} onChange={(e) => setResourceName(e.target.value)} placeholder="Ambulance-101" required /></label>
                <label>Type<select value={resourceType} onChange={(e) => setResourceType(e.target.value)}>{["AMBULANCE","FIRE_TRUCK","POLICE_CAR","RESCUE_BOAT","HELICOPTER","MEDICAL_TEAM"].map((value) => <option key={value}>{value}</option>)}</select></label>
                <label>Location<input value={resourceLocation} onChange={(e) => setResourceLocation(e.target.value)} placeholder="Central station" required /></label>
                <label>Contact<input value={resourceContact} onChange={(e) => setResourceContact(e.target.value)} placeholder="Radio Channel 5" /></label>
                <button className="primary-button" type="submit">Add resource</button>
              </form>
              <div className="table-wrap"><table className="incident-table"><thead><tr><th>Name</th><th>Type</th><th>Location</th><th>Status</th><th>Action</th></tr></thead><tbody>
                {resources.map((resource) => (
                  <tr key={resource.id}><td>{resource.name}</td><td>{resource.type}</td><td>{resource.location}</td><td>{resource.status}</td><td>
                    <select value={resource.status} onChange={(e) => handleResourceStatus(resource.id, e.target.value)}>
                      {["AVAILABLE","DEPLOYED","MAINTENANCE","RETIRED"].map((status) => <option key={status}>{status}</option>)}
                    </select>{" "}<button className="text-button danger" onClick={() => handleDeleteResource(resource.id)}>Delete</button>
                  </td></tr>
                ))}
              </tbody></table></div>
              {resources.length === 0 && <div className="empty-state"><p>No resources found.</p></div>}
            </section>
          )}

          {activePage === "Response Teams" && (
            <section className="panel">
              <div className="panel-header"><div><h2>Response Teams</h2><p>Create and monitor dispatch assignments</p></div></div>
              <form onSubmit={handleCreateDispatch} className="incident-form" style={{ margin: "16px" }}>
                <label>Incident<select value={dispatchIncidentId} onChange={(e) => setDispatchIncidentId(e.target.value)} required><option value="">Select incident</option>{incidents.filter((item) => item.status !== "CLOSED").map((item) => <option key={item.backendId} value={item.backendId}>{item.id} - {item.title}</option>)}</select></label>
                <label>Resource<select value={dispatchResourceId} onChange={(e) => setDispatchResourceId(e.target.value)} required><option value="">Select available resource</option>{resources.filter((item) => item.status === "AVAILABLE").map((item) => <option key={item.id} value={item.id}>{item.name} - {item.location}</option>)}</select></label>
                <label>Notes<textarea value={dispatchNotes} onChange={(e) => setDispatchNotes(e.target.value)} placeholder="Dispatch instructions" rows={3} /></label>
                <button className="primary-button" type="submit">Create dispatch</button>
              </form>
              <div className="table-wrap"><table className="incident-table"><thead><tr><th>ID</th><th>Incident</th><th>Resource</th><th>Status</th><th>Action</th></tr></thead><tbody>
                {dispatches.map((dispatch) => <tr key={dispatch.id}><td>DSP-{dispatch.id}</td><td>{dispatch.incidentTitle}</td><td>{dispatch.resourceName}</td><td>{dispatch.status}</td><td><select value={dispatch.status} onChange={(e) => handleDispatchStatus(dispatch.id, e.target.value)}>{["DISPATCHED","IN_TRANSIT","ON_SCENE","COMPLETED","CANCELLED"].map((status) => <option key={status}>{status}</option>)}</select></td></tr>)}
              </tbody></table></div>
              {dispatches.length === 0 && <div className="empty-state"><p>No dispatch records found.</p></div>}
            </section>
          )}

          {activePage === "Activity Logs" && (
            <section className="panel">
              <div className="panel-header"><div><h2>Activity Logs</h2><p>Recent incident and dispatch activity</p></div></div>
              <div className="table-wrap"><table className="incident-table"><thead><tr><th>Time</th><th>Activity</th><th>Details</th></tr></thead><tbody>
                {dispatches.map((dispatch) => <tr key={`dispatch-${dispatch.id}`}><td>{dispatch.dispatchedAt ? new Date(dispatch.dispatchedAt).toLocaleString() : "-"}</td><td>Dispatch</td><td>{dispatch.resourceName} → {dispatch.incidentTitle} ({dispatch.status})</td></tr>)}
                {incidents.map((incident) => <tr key={`incident-${incident.backendId}`}><td>{incident.createdAt ? new Date(incident.createdAt).toLocaleString() : "-"}</td><td>Incident</td><td>{incident.title} at {incident.location} ({incident.status})</td></tr>)}
              </tbody></table></div>
            </section>
          )}

          {activePage === "Settings" && (
            <section className="panel">
              <div className="panel-header"><div><h2>Authentication</h2><p>MySQL-backed AEGIS accounts</p></div></div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: "16px", padding: "16px" }}>
                <form onSubmit={handleLogin} className="incident-form">
                  <h3>Sign in</h3>
                  <label>Username<input value={authUsername} onChange={(e) => setAuthUsername(e.target.value)} required /></label>
                  <label>Password<input type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} required /></label>
                  <button className="primary-button" type="submit">Login</button>
                </form>
                <form onSubmit={handleRegister} className="incident-form">
                  <h3>Register</h3>
                  <label>Username<input value={authUsername} onChange={(e) => setAuthUsername(e.target.value)} required /></label>
                  <label>Password<input type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} required /></label>
                  <label>Role<select value={authRole} onChange={(e) => setAuthRole(e.target.value)}><option>OFFICIAL</option><option>RESPONDER</option></select></label>
                  <button className="secondary-button" type="submit">Create account</button>
                </form>
              </div>
              {authenticatedUser && <div style={{ padding: "16px" }}><strong>Signed in:</strong> {authenticatedUser} <button className="text-button danger" onClick={handleLogout}>Logout</button></div>}
            </section>
          )}

          <footer className="page-footer">
            <span>
              AEGIS <span className="footer-dot">•</span> Emergency Operations
              Platform
            </span>
            <span>
              Backend-connected frontend <span className="footer-dot">•</span>{" "}
              Not a live emergency service
            </span>
          </footer>
        </div>
      </main>

      {showCreateForm && (
        <div className="modal-backdrop" onClick={closeCreateForm}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-incident-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2 id="create-incident-title">Create incident</h2>
                <p>This incident will be submitted to the backend.</p>
              </div>

              <button
                className="icon-button"
                onClick={closeCreateForm}
                aria-label="Close form"
                disabled={creating}
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={createIncident} className="incident-form">
              <label>
                Incident title
                <input
                  value={newTitle}
                  onChange={(event) => setNewTitle(event.target.value)}
                  placeholder="e.g. Medical emergency"
                  required
                  maxLength={150}
                />
              </label>

              <label>
                Location
                <input
                  value={newLocation}
                  onChange={(event) => setNewLocation(event.target.value)}
                  placeholder="Enter incident location"
                  required
                  maxLength={200}
                />
              </label>

              <label>
                Incident type
                <select
                  value={newType}
                  onChange={(event) => setNewType(event.target.value)}
                  required
                >
                  {INCIDENT_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Description
                <textarea
                  value={newDescription}
                  onChange={(event) => setNewDescription(event.target.value)}
                  placeholder="Describe the emergency..."
                  rows={3}
                  maxLength={2000}
                />
              </label>

              {!backendConnected && (
                <p style={{ color: "#b45309", fontSize: "13px" }}>
                  The API is not currently connected. Check that the backend
                  services are running before submitting.
                </p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeCreateForm}
                  disabled={creating}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={creating || !backendConnected}
                >
                  <Plus size={17} />
                  {creating ? "Creating..." : "Create incident"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;