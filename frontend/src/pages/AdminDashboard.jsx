import React, { useEffect, useState } from "react";
import { Card, Row, Col, Button, Spinner, Alert, Badge } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Filler,
} from "chart.js";
import { Pie, Bar, Line } from "react-chartjs-2";
import Body from "./Body";
import "./AdminDashboard.css";
import { useToast } from "../components/ToastContext";

ChartJS.register(
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Filler
);

function AdminDashboard() {
  const navigate = useNavigate();
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [roleCheckDone, setRoleCheckDone] = useState(false);

  // Protect route: only allow admins and superadmins
  useEffect(() => {
    const role = localStorage.getItem("role");
    if (role !== "admin" && role !== "superadmin") {
      toast.error("Access denied. Admins only.");
      navigate("/home");
      return;
    }
    setRoleCheckDone(true);
  }, [navigate]);

  // Fetch all stats only after role check
  useEffect(() => {
    if (!roleCheckDone) return;

    const fetchStats = async () => {
      try {
        setLoading(true);
        setError(null);

        const [usersRes, incidentsRes, feedbackRes] = await Promise.all([
          axios.get("http://localhost:5000/api/users/count", {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
          }),
          axios.get("http://localhost:5000/api/incidents/count", {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
          }),
          axios.get("http://localhost:5000/api/feedback/count", {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
          }),
        ]);

        setStats({
          users: usersRes.data || { total: 0, superadmins: 0, admins: 0, residents: 0 },
          incidents: incidentsRes.data || { total: 0, monthly: [] },
          feedback: feedbackRes.data || { total: 0, positive: 0, negative: 0 },
        });
      } catch (err) {
        console.error("Failed to fetch stats", err);
        setError("Failed to load dashboard data. Please try refreshing.");
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [roleCheckDone]);

  // Redirect handlers
  const handlePublicStatus = () => navigate("/incident-status");
  const handleManageIncidents = () => navigate("/complaint-management");
  const handleFeedback = () => navigate("/feedback-management");
  const handleUsers = () => navigate("/user-management");
  const handleAnnouncements = () => navigate("/announcements");
  const handleBackupRestore = () => navigate("/backup-restore");

  // Loading state
  if (!roleCheckDone || loading) {
    return (
      <Body>
        <div className="d-flex justify-content-center align-items-center min-vh-100">
          <div className="text-center">
            <Spinner animation="border" className="mb-3" />
            <p className="mb-0">Loading Admin Dashboard...</p>
          </div>
        </div>
      </Body>
    );
  }

  // Error state
  if (error) {
    return (
      <Body>
        <div className="d-flex justify-content-center align-items-center min-vh-100">
          <div className="text-center">
            <Alert variant="danger">
              <Alert.Heading>Error!</Alert.Heading>
              <p>{error}</p>
              <Button variant="primary" onClick={() => window.location.reload()}>
                Retry
              </Button>
            </Alert>
          </div>
        </div>
      </Body>
    );
  }

  // All possible incident types for "not reported" comparison
  const allIncidentTypes = [
    "Theft", "Robbery", "Fire", "Medical Emergency", "Physical Assault",
    "Missing Person", "Illegal Drugs", "Shooting Incident", "Kidnapping",
    "Sexual Harassment", "Flood Emergency", "Explosion",
    "Street Fight", "Bullying/Threat", "Vandalism", "Blocked Road",
    "Illegal Parking", "Broken Streetlight", "Suspicious Person",
    "Minor Accident", "Illegal Construction", "Water Supply Interruption",
    "Noise Complaint", "Improper Waste Disposal", "Trash Not Collected",
    "Stray Dogs/Cats", "Foul Odor", "Minor Road Damage",
    "Street Light Not Working", "Overflowing Drainage", "Illegal Vending",
    "Smoke Nuisance", "Barangay Property Damage"
  ];

  // Categorize reported vs non-reported types
  const reportedTypes = new Set(
    (stats.incidents.typeDistribution || []).map((t) => t.type)
  );

  const typesWithNoReports = allIncidentTypes.filter(
    (type) => !reportedTypes.has(type)
  );

  const topReported = (stats.incidents.typeDistribution || []).slice(0, 5);
  const leastReported = (stats.incidents.typeDistribution || []).slice(-3).reverse();

  // Chart data with fallbacks
  const pieData = {
    labels: ["SuperAdmins", "Admins", "Residents"],
    datasets: [
      {
        data: [
          stats.users.superadmins || 0,
          stats.users.admins || 0,
          stats.users.residents || 0,
        ],
        backgroundColor: ["#6f42c1", "#007bff", "#28a745"],
        borderWidth: 2,
      },
    ],
  };

  const barData = {
    labels: ["Positive", "Negative"],
    datasets: [
      {
        label: "Feedback Count",
        data: [stats.feedback.positive || 0, stats.feedback.negative || 0],
        backgroundColor: ["#17a2b8", "#dc3545"],
        borderRadius: 8,
        datalabels: {
          display: true,
          color: 'white',
          font: {
            weight: 'bold'
          }
        }
      },
    ],
  };

  const lineData = {
    labels: stats.incidents.monthly?.map((m) => m.month) || ["No Data"],
    datasets: [
      {
        label: "Incidents",
        data: stats.incidents.monthly?.map((m) => m.count) || [0],
        borderColor: "#ffc107",
        backgroundColor: "rgba(255,193,7,0.3)",
        fill: true,
        tension: 0.4,
        stepped: false,
      },
    ],
  };

  const severityByMonth = stats.incidents.severityByMonth || [];
  const severityMonths = severityByMonth.map((s) => s.month);
  const severityColors = {
    High: "#dc3545",
    Medium: "#fd7e14",
    Neutral: "#6c757d",
    Minor: "#20c997",
  };
  const severityData = {
    labels: severityMonths.length ? severityMonths : ["No Data"],
    datasets: ["High", "Medium", "Neutral", "Minor"].map((severity) => ({
      label: severity,
      data: severityByMonth.map((s) => s[severity] || 0),
      backgroundColor: severityColors[severity],
      stack: "severity",
    })),
  };

  const severityOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: "top" },
      tooltip: {
        callbacks: {
          label: function(context) {
            return context.dataset.label + ": " + Math.round(context.parsed.y);
          },
        },
      },
    },
    scales: {
      x: { stacked: true },
      y: {
        stacked: true,
        beginAtZero: true,
        ticks: { callback: function(value) { return Math.round(value); }, stepSize: 1 },
      },
    },
  };

  // Horizontal Bar chart for incident type distribution
  const typeDistData = {
    labels: (stats.incidents.typeDistribution || []).map((t) => t.type),
    datasets: [
      {
        label: "Reported Incidents",
        data: (stats.incidents.typeDistribution || []).map((t) => t.count),
        backgroundColor: [
          "#dc3545", "#fd7e14", "#ffc107", "#20c997", "#0d6efd",
          "#6f42c1", "#d63384", "#198754", "#0dcaf0", "#6610f2",
          "#e83e8c", "#f44336", "#ff9800", "#4caf50", "#2196f3",
          "#9c27b0", "#00bcd4", "#ff5722", "#795548", "#607d8b",
        ],
        borderRadius: 6,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: 800,
      easing: "easeOutQuart",
    },
    plugins: {
      legend: {
        position: "top",
        labels: {
          usePointStyle: true,
          pointStyle: "circle",
          padding: 16,
          font: {
            weight: "600",
            size: 12,
          },
        },
      },
      tooltip: {
        backgroundColor: "rgba(30, 40, 60, 0.95)",
        titleFont: { weight: "700" },
        cornerRadius: 10,
        padding: 12,
        displayColors: true,
        callbacks: {
          label: function(context) {
            return context.dataset.label + ': ' + Math.round(context.parsed.y);
          }
        }
      },
      scales: {
        y: {
          ticks: {
            callback: function(value) {
              return Math.round(value);
            },
            stepSize: 1
          }
        },
        x: {
          ticks: {
            maxRotation: 45
          }
        }
      }
    },
  };

  return (
    <Body>
      <div className="admin-dashboard">
        {/* Dashboard Statistics */}
        <section className="stats-section mb-4">
          <h3 className="section-title mb-3">Incident and Complaint Management</h3>
          <Row className="g-3">
            <Col md={6} lg={4}>
              <Card className="stat-card clickable h-100" onClick={handlePublicStatus}>
                <Card.Body className="text-center d-flex flex-column justify-content-center">
                  <Card.Title>Public Status View</Card.Title>
                  <Card.Text className="fw-bold text-info fs-4 mb-1">
                    {stats.incidents.total || 0} Total
                  </Card.Text>
                  <small className="text-muted">What residents see</small>
                </Card.Body>
              </Card>
            </Col>

            <Col md={6} lg={4}>
              <Card className="stat-card clickable h-100" onClick={handleManageIncidents}>
                <Card.Body className="text-center d-flex flex-column justify-content-center">
                  <Card.Title>Manage Incidents</Card.Title>
                  <Card.Text className="fw-bold text-warning fs-4 mb-1">
                    Full Control
                  </Card.Text>
                  <small className="text-muted">Update status and records</small>
                </Card.Body>
              </Card>
            </Col>

            <Col md={6} lg={4}>
              <Card className="stat-card clickable h-100" onClick={handleUsers}>
                <Card.Body className="text-center d-flex flex-column justify-content-center">
                  <Card.Title>Users</Card.Title>
                  <Card.Text className="fw-bold text-success fs-3 mb-0">
                    {stats.users.total || 0}
                  </Card.Text>
                </Card.Body>
              </Card>
            </Col>

            <Col md={6} lg={4}>
              <Card className="stat-card clickable h-100" onClick={handleFeedback}>
                <Card.Body className="text-center d-flex flex-column justify-content-center">
                  <Card.Title>Feedback</Card.Title>
                  <Card.Text className="fw-bold text-info fs-3 mb-0">
                    {stats.feedback.total || 0}
                  </Card.Text>
                </Card.Body>
              </Card>
            </Col>

            <Col md={6} lg={4}>
              <Card className="stat-card h-100">
                <Card.Body className="text-center d-flex flex-column justify-content-center">
                  <Card.Title>Total Actions</Card.Title>
                  <Card.Text className="fw-bold text-warning fs-3 mb-0">
                    {(stats.incidents.total || 0) + (stats.feedback.total || 0)}
                  </Card.Text>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </section>

        {/* Charts Section */}
        <section className="charts-section mb-4">
          <h3 className="section-title mb-3">Visual Statistics</h3>
          <Row className="g-3">
            <Col md={6}>
              <Card className="chart-card h-100">
                <div className="chart-card-header gradient-purple">
                  <div>
                    <Card.Title className="chart-card-title mb-0">User Distribution</Card.Title>
                    <small className="chart-card-subtitle">{stats.users.total || 0} total accounts</small>
                  </div>
                </div>
                <Card.Body className="p-3">
                  <div style={{ height: "300px" }}>
                    <Pie data={pieData} options={chartOptions} />
                  </div>
                </Card.Body>
              </Card>
            </Col>
            <Col md={6}>
              <Card className="chart-card h-100">
                <div className="chart-card-header gradient-teal">
                  <div>
                    <Card.Title className="chart-card-title mb-0">Feedback Overview</Card.Title>
                    <small className="chart-card-subtitle">
                      {stats.feedback.positive || 0} positive / {stats.feedback.negative || 0} negative
                    </small>
                  </div>
                </div>
                <Card.Body className="p-3">
                  <div style={{ height: "300px" }}>
                    <Bar data={barData} options={chartOptions} />
                  </div>
                </Card.Body>
              </Card>
            </Col>

            <Col md={12}>
              <Card className="chart-card">
                <div className="chart-card-header gradient-blue">
                  <div>
                    <Card.Title className="chart-card-title mb-0">Incident Reports (Monthly)</Card.Title>
                    <small className="chart-card-subtitle">{stats.incidents.total || 0} total incidents</small>
                  </div>
                </div>
                <Card.Body className="p-3">
                  <div style={{ height: "400px" }}>
                    <Line data={lineData} options={chartOptions} />
                  </div>
                </Card.Body>
              </Card>
            </Col>

            <Col md={12}>
              <Card className="chart-card">
                <div className="chart-card-header gradient-orange">
                  <div>
                    <Card.Title className="chart-card-title mb-0">Incident Severity by Month</Card.Title>
                    <small className="chart-card-subtitle">High / Medium / Neutral / Minor</small>
                  </div>
                </div>
                <Card.Body className="p-3">
                  <div style={{ height: "400px" }}>
                    <Bar data={severityData} options={severityOptions} />
                  </div>
                </Card.Body>
              </Card>
            </Col>

            {/* Incident Type Distribution Horizontal Bar Chart */}
            {(stats.incidents.typeDistribution || []).length > 0 && (
              <Col md={12}>
                <Card className="chart-card">
                  <div className="chart-card-header gradient-red">
                    <div>
                      <Card.Title className="chart-card-title mb-0">Incident Type Distribution</Card.Title>
                      <small className="chart-card-subtitle">Reported types</small>
                    </div>
                  </div>
                  <Card.Body className="p-3">
                    <div style={{ height: `${Math.max(300, (stats.incidents.typeDistribution || []).length * 45)}px` }}>
                      <Bar
                        data={typeDistData}
                        options={{
                          ...chartOptions,
                          indexAxis: 'y',
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: {
                            ...chartOptions.plugins,
                            legend: { display: false },
                          },
                          scales: {
                            x: {
                              ticks: {
                                callback: function(value) { return Math.round(value); },
                                stepSize: 1
                              }
                            },
                            y: {
                              ticks: { maxRotation: 0 }
                            }
                          }
                        }}
                      />
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            )}
          </Row>
        </section>

        {/* Incident Type Breakdown Summary */}
        <section className="stats-section mb-4">
          <h3 className="section-title mb-3">Incident Type Breakdown</h3>
          <Row className="g-3">
            <Col md={6}>
              <Card className="chart-card h-100">
                <Card.Body className="p-3">
                  <Card.Title>Top Reported Types</Card.Title>
                  {topReported.length > 0 ? (
                    <div className="mt-2">
                      {topReported.map((item, idx) => (
                        <div key={idx} className="d-flex justify-content-between align-items-center border-bottom py-2">
                          <span>
                            <Badge bg="primary" className="me-2">{idx + 1}</Badge>
                            {item.type}
                          </span>
                          <Badge bg="warning" className="fs-6">{item.count} report{item.count !== 1 ? 's' : ''}</Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted mt-2 mb-0">No incident reports yet.</p>
                  )}
                </Card.Body>
              </Card>
            </Col>

            <Col md={6}>
              <Card className="chart-card h-100">
                <Card.Body className="p-3">
                  <Card.Title>Least Reported Types</Card.Title>
                  {leastReported.length > 0 ? (
                    <div className="mt-2">
                      {leastReported.map((item, idx) => (
                        <div key={idx} className="d-flex justify-content-between align-items-center border-bottom py-2">
                          <span>
                            <Badge bg="secondary" className="me-2">{idx + 1}</Badge>
                            {item.type}
                          </span>
                          <Badge bg="info" className="fs-6">{item.count} report{item.count !== 1 ? 's' : ''}</Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted mt-2 mb-0">All reported types have equal or sufficient data.</p>
                  )}
                </Card.Body>
              </Card>
            </Col>

            <Col md={12}>
              <Card className="chart-card">
                <Card.Body className="p-3">
                  <Card.Title>Incident Types with No Reports</Card.Title>
                  <p className="text-muted mb-2">These incident types are available in the reporting form but have zero submissions:</p>
                  {typesWithNoReports.length > 0 ? (
                    <div className="d-flex flex-wrap gap-2 mt-2">
                      {typesWithNoReports.map((type, idx) => (
                        <Badge key={idx} bg="light" text="dark" className="p-2 border">
                          {type}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <Alert variant="success" className="mt-2 mb-0">
                      All incident types have been reported!
                    </Alert>
                  )}
                  <p className="text-muted mt-3 mb-0">
                    <small>
                      Total reportable types: <strong>{allIncidentTypes.length}</strong> |
                      Reported: <strong>{reportedTypes.size}</strong> |
                      Not reported: <strong>{typesWithNoReports.length}</strong>
                    </small>
                  </p>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </section>

        {/* Management Section - NO CREATE ADMIN */}
        <section className="management-section">
          <h3 className="section-title mb-3">Quick Management Actions</h3>
          <Row className="g-3">
            <Col md={6} lg={4}>
              <Card className="management-card h-100">
                <Card.Body>
                  <Card.Title>Full Incident Management</Card.Title>
                  <Card.Text>Update status, view records, mark as solved.</Card.Text>
                  <Button
                    variant="warning"
                    className="w-100"
                    onClick={handleManageIncidents}
                  >
                    Manage Incidents
                  </Button>
                </Card.Body>
              </Card>
            </Col>
            <Col md={6} lg={4}>
              <Card className="management-card h-100">
                <Card.Body>
                  <Card.Title>Feedback Management</Card.Title>
                  <Card.Text>Review and manage feedback submitted by citizens.</Card.Text>
                  <Button
                    variant="info"
                    className="w-100"
                    onClick={handleFeedback}
                  >
                    Go to Feedback
                  </Button>
                </Card.Body>
              </Card>
            </Col>
            <Col md={6} lg={4}>
              <Card className="management-card h-100">
                <Card.Body>
                  <Card.Title>User Management</Card.Title>
                  <Card.Text>Manage user accounts, roles, and permissions.</Card.Text>
                  <Button
                    variant="success"
                    className="w-100"
                    onClick={handleUsers}
                  >
                    Go to Users
                  </Button>
                </Card.Body>
              </Card>
            </Col>
            <Col md={6} lg={4}>
              <Card className="management-card h-100">
                <Card.Body>
                  <Card.Title>Announcements</Card.Title>
                  <Card.Text>Post and manage barangay announcements.</Card.Text>
                  <Button
                    variant="secondary"
                    className="w-100"
                    onClick={handleAnnouncements}
                  >
                    Go to Announcements
                  </Button>
                </Card.Body>
              </Card>
            </Col>
            {/* Backup and Restore - SUPERADMIN ONLY (backend-enforced) */}
            {localStorage.getItem("role") === "superadmin" && (
              <Col md={6} lg={4}>
                <Card className="management-card h-100">
                  <Card.Body>
                    <Card.Title>Backup and Restore</Card.Title>
                    <Card.Text>Create encrypted database backups and restore from encrypted files.</Card.Text>
                    <Button
                      variant="dark"
                      className="w-100"
                      onClick={handleBackupRestore}
                    >
                      Go to Backup and Restore
                    </Button>
                  </Card.Body>
                </Card>
              </Col>
            )}
          </Row>
        </section>
      </div>
    </Body>
  );
}

export default AdminDashboard;
