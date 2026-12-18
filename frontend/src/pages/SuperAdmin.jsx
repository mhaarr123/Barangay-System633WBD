import React, { useEffect, useState } from "react";
import { Card, Row, Col, Button, Spinner, Alert, Badge } from "react-bootstrap";
import { Link, useNavigate } from "react-router-dom";
import axios from "../apiClient";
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
import Body from "./body";
import "./SuperAdmin.css";
import { useToast } from "../components/toastContext";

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

function SuperAdmin() {
  const navigate = useNavigate();
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [roleCheckDone, setRoleCheckDone] = useState(false);

  // Protect route: only allow super admins
  useEffect(() => {
    const role = localStorage.getItem("role");
    if (role !== "superadmin") {
      toast.error("Access denied. Super Admins only.");
      navigate("/home");
      return;
    }
    setRoleCheckDone(true);
  }, [navigate, toast]);

  // Fetch all stats only after role check
  useEffect(() => {
    if (!roleCheckDone) return;

    const fetchStats = async () => {
      try {
        setLoading(true);
        setError(null);

        const [usersRes, incidentsRes, feedbackRes] = await Promise.all([
          axios.get("/api/users/count", {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
          }),
          axios.get("/api/incidents/count", {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
          }),
          axios.get("/api/feedback/count", {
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
  const handleManageIncidents = () => navigate("/complaint-management");
  const handleFeedback = () => navigate("/feedback-management");
  const handleUsers = () => navigate("/user-management");
  const handleAnnouncements = () => navigate("/announcements");
  const handleCreateAdmin = () => navigate("/create-admin");
  const handleBackupRestore = () => navigate("/backup-restore");

  const dashboardHeader = roleCheckDone && (
    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
      <h1 className="section-title mb-0">Dashboard</h1>
      <Button as={Link} to="/backup-restore" variant="primary">
        <i className="bi bi-database-down me-2" aria-hidden="true" />
        Record Backup
      </Button>
    </div>
  );

  // Loading state
  if (!roleCheckDone || loading) {
    return (
      <Body>
        <div className="superadmin-dashboard">
          {dashboardHeader}
          <div className="text-center py-5">
            <Spinner animation="border" className="mb-3" />
            <p className="mb-0">Loading Super Admin Dashboard...</p>
          </div>
        </div>
      </Body>
    );
  }

  // Error state
  if (error) {
    return (
      <Body>
        <div className="superadmin-dashboard">
          {dashboardHeader}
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
  };

  return (
    <Body>
      <div className="superadmin-dashboard">
        {/* Dashboard Statistics */}
        <section className="stats-section mb-4">
          {dashboardHeader}
          <Row className="g-3">
            <Col md={6} lg={4}>
              <Card as={Link} to="/incident-status" className="stat-card clickable h-100">
                <Card.Body className="text-center d-flex flex-column justify-content-center">
                  <Card.Title>Ongoing Incident/Complaint</Card.Title>
                  <Card.Text className="fw-bold text-info fs-4 mb-1">
                    {stats.incidents.total || 0} Total
                  </Card.Text>
                  <small className="text-muted">Open cases only</small>
                </Card.Body>
              </Card>
            </Col>

            <Col md={6} lg={4}>
              <Card as={Link} to="/complaint-management" className="stat-card clickable h-100">
                <Card.Body className="text-center d-flex flex-column justify-content-center">
                  <Card.Title>Incident/Complaint Management</Card.Title>
                  <Card.Text className="fw-bold text-warning fs-4 mb-1">
                    Manage Incidents
                  </Card.Text>
                  <small className="text-muted">
                    Update status, view records, mark solved
                  </small>
                </Card.Body>
              </Card>
            </Col>

            <Col md={6} lg={4}>
              <Card as={Link} to="/user-management" className="stat-card clickable h-100">
                <Card.Body className="text-center d-flex flex-column justify-content-center">
                  <Card.Title>User Management</Card.Title>
                  <Card.Text className="fw-bold text-success fs-3 mb-0">
                    {stats.users.total || 0}
                  </Card.Text>
                </Card.Body>
              </Card>
            </Col>

            <Col md={6} lg={4}>
              <Card as={Link} to="/feedback-management" className="stat-card clickable h-100">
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
          <h2 className="section-title mb-3">Visual Statistics</h2>
          <Row className="g-3">
            <Col md={6}>
              <Card className="chart-card h-100">
                <div className="chart-card-header gradient-purple">
                  <div>
                    <Card.Title className="chart-card-title mb-0">User Statistics</Card.Title>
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
          </Row>
        </section>

        {/* Management Section */}
        <section className="management-section">
          <h2 className="section-title mb-3">Quick Management Actions</h2>
          <Row className="g-3">
            <Col md={6} lg={4}>
              <Card className="management-card h-100">
                <Card.Body>
                  <Card.Title>Create Admin Account</Card.Title>
                  <Card.Text>
                    Create new Barangay Admin accounts.
                  </Card.Text>
                  <Button
                    variant="primary"
                    className="w-100"
                    onClick={handleCreateAdmin}
                  >
                    Create Admin
                  </Button>
                </Card.Body>
              </Card>
            </Col>
            <Col md={6} lg={4}>
              <Card className="management-card h-100">
                <Card.Body>
                  <Card.Title>Full Incident Management</Card.Title>
                  <Card.Text>Complete admin control with records view.</Card.Text>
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
                  <Card.Text>Post and manage barangay announcements and ordinances.</Card.Text>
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
            <Col md={6} lg={4}>
              <Card className="management-card h-100">
                <Card.Body>
                  <Card.Title>Backup and Restore</Card.Title>
                  <Card.Text>Create encrypted database backups and restore from encrypted files.</Card.Text>
                  <Button variant="dark" className="w-100" onClick={handleBackupRestore}>
                    Go to Backup and Restore
                  </Button>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </section>
      </div>
    </Body>
  );
}

export default SuperAdmin;
