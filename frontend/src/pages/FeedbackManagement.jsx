import React, { useState, useEffect } from "react";
import { Row, Col, Button, Table, Form } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import axios from "../apiClient";
import Body from "./body"; // ✅ Unified layout wrapper
import "./FeedbackManagement.css";
import { useToast } from "../components/toastContext";

function FeedbackManagement() {
  const navigate = useNavigate();
  const toast = useToast();
  const [feedbacks, setFeedbacks] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");

const fetchFeedbacks = async () => {
    try {
      const res = await axios.get("/api/feedback", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setFeedbacks(res.data);
    } catch (err) {
      console.error("Failed to fetch feedback", err);
    }
  };


  useEffect(() => {
    axios.get("/api/feedback", {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    })
      .then((res) => setFeedbacks(res.data))
      .catch((err) => console.error("Failed to fetch feedback", err));
  }, []);

  // ✅ Delete feedback
const handleDeleteFeedback = async (id) => {
    if (window.confirm("Are you sure you want to delete this feedback?")) {
      try {
const res = await axios.delete(`/api/feedback/${id}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        toast.success(res.data.message);
        fetchFeedbacks();
      } catch (err) {
        toast.error(err.response?.data?.error || "Failed to delete feedback");
      }
    }
  };

  // ✅ Date/Time Formatter
  const formatDateTime = (dateString) => {
    if (!dateString) return "-"; // handle empty values
    const date = new Date(dateString);

    const options = {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    };

    return date.toLocaleString("en-US", options);
  };

  // ✅ Filter logic with safe fallbacks
  const filteredFeedbacks = feedbacks.filter((fb) => {
    const name = fb.name || "";
    const email = fb.email || "";
    const message = fb.message || "";

    return searchTerm
      ? message.toLowerCase().includes(searchTerm.toLowerCase()) ||
          name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          email.toLowerCase().includes(searchTerm.toLowerCase())
      : true;
  });

  // ✅ Helper: render stars
  const renderStars = (rating) => {
    return [...Array(5)].map((_, i) => (
      <span key={i} className={i < rating ? "star filled" : "star"}>
        ★
      </span>
    ));
  };

  // ✅ Back to Dashboard handler (dynamic based on role)
  const handleBackToDashboard = () => {
    const role = localStorage.getItem("role");
    if (role === "superadmin") {
      navigate("/superadmin"); // Super Admin dashboard
    } else {
      navigate("/admin-dashboard"); // Admin dashboard
    }
  };

  return (
    <Body>
      <div className="feedback-management">
        {/* Header */}
        <header className="feedback-header">
          <h2>Citizen Feedback Management</h2>
<Button variant="secondary" onClick={handleBackToDashboard}>
            Back to Dashboard
          </Button>
        </header>

        {/* Search */}
        <section className="filter-section">
          <Row>
            <Col md={6}>
              <Form.Label>Search Feedback</Form.Label>
              <Form.Control
                type="text"
                placeholder="Search by name/email/message"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </Col>
          </Row>
        </section>

        {/* Feedback List */}
        <section className="feedback-list-section">
          <Table striped bordered hover responsive>
            <thead>
              <tr>
                <th>Date Submitted</th>
                <th>Name</th>
                <th>Email</th>
                <th>Rating</th>
                <th>Message</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredFeedbacks.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center">
                    No feedback found
                  </td>
                </tr>
              ) : (
                filteredFeedbacks.map((fb) => (
                  <tr key={fb.id}>
                    <td>{formatDateTime(fb.date_submitted)}</td>
                    <td>{fb.name}</td>
                    <td>{fb.email}</td>
                    <td>{renderStars(fb.rating)}</td>
                    <td>{fb.message}</td>
                    <td>
                      <Button
variant="danger"
                        size="sm"
                        onClick={() => handleDeleteFeedback(fb.id)}
                      >
                        Delete
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </section>
      </div>
    </Body>
  );
}

export default FeedbackManagement;
