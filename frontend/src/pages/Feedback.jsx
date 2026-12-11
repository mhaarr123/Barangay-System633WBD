import React, { useState } from "react";
import { Form, Button } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import axios from "../apiClient"; // ✅ Import axios for API calls
import Header from "./Header"; // ✅ Import shared Header
import "./Feedback.css";
import { useToast } from "../components/toastContext";

function Feedback() {
  const navigate = useNavigate();
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comments, setComments] = useState("");
  const [submitting, setSubmitting] = useState(false);

const handleSubmit = async (e) => {
    e.preventDefault();

    if (rating === 0) {
      toast.warning("Please select a star rating before submitting.");
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("You must be logged in to submit feedback.");
      return;
    }

    try {
      setSubmitting(true);
      await axios.post("/api/feedback/submit",
        {
          rating,
          message: comments,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      toast.success("Thank you for your feedback!");
      navigate("/home");
    } catch (err) {
      console.error("Feedback submission error:", err);
      toast.error("Failed to submit feedback. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackHome = () => {
    navigate("/home"); // ✅ Back to Homepage button
  };

  return (
    <div className="feedback-page">
      {/* ✅ Shared Header */}
      <Header />

      {/* Centered Feedback Form */}
      <main id="main-content" className="feedback-content" tabIndex="-1">
        <div className="feedback-form-container">
          <h1 className="form-heading">We value your opinion</h1>
          <Form onSubmit={handleSubmit}>
            {/* Rating */}
            <Form.Group className="feedback-form">
              <Form.Label>How would you rate your overall experience?</Form.Label>
              <div className="star-rating" role="group" aria-label="Rating out of five stars">
                {[...Array(5)].map((star, index) => {
                  const ratingValue = index + 1;
                  return (
                    <button
                      type="button"
                      key={index}
                      className={`star ${
                        ratingValue <= (hover || rating) ? "filled" : ""
                      }`}
                      aria-label={`${ratingValue} ${ratingValue === 1 ? "star" : "stars"}`}
                      aria-pressed={rating === ratingValue}
                      onClick={() => setRating(ratingValue)}
                      onMouseEnter={() => setHover(ratingValue)}
                      onMouseLeave={() => setHover(rating)}
                    >
                      ★
                    </button>
                  );
                })}
              </div>
            </Form.Group>

            {/* Comments */}
            <Form.Group className="feedback-form" controlId="comments">
              <Form.Label>
                Kindly take a moment to tell us what you think
              </Form.Label>
              <Form.Control
                as="textarea"
                rows={4}
                placeholder="Enter your feedback here..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                required
              />
            </Form.Group>

            {/* Submit */}
            <Button variant="primary" type="submit" className="feedback-button" disabled={submitting}>
              {submitting ? "Sending…" : "Share my feedback"}
            </Button>

            {/* Back to Homepage */}
            <Button
              variant="secondary"
              type="button"
              className="back-button"
              onClick={handleBackHome}
            >
              Back to Homepage
            </Button>
          </Form>
        </div>
      </main>
    </div>
  );
}

export default Feedback;
