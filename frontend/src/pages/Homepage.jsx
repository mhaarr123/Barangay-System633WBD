import React, { useEffect, useState, useRef } from "react";
import { Button, Card, Row, Col, Spinner } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import axios from "../apiClient";
import "./Homepage.css";
import Header from "./Header";

function Homepage({ faqs, chatbotEntries }) {
  const navigate = useNavigate();
  const [announcements, setAnnouncements] = useState([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const messagesEndRef = useRef(null);

  // Weather states
  const [weather, setWeather] = useState(null);
  const [forecast, setForecast] = useState([]);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [errorWeather, setErrorWeather] = useState(null);
  const [weatherSource, setWeatherSource] = useState(null);
  const [weatherRetry, setWeatherRetry] = useState(0);

  useEffect(() => {
    const fetchAnnouncements = async () => {
      try {
        const res = await axios.get("/api/announcements");
        setAnnouncements(res.data);
      } catch (err) {
        console.error("Failed to fetch announcements", err);
      }
    };
    fetchAnnouncements();
  }, []);

  // Auto-scroll to bottom when new messages are added
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages]);

  // Date/Time Formatter
  const formatDateTime = (dateString) => {
    if (!dateString) return "-";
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

  // Check Incident Status handler
  const handleCheckStatus = () => {
    navigate("/incident-status");
  };

  // Weather fetch
  useEffect(() => {
    const fetchWeather = async () => {
      try {
        setLoadingWeather(true);
        setErrorWeather(null);
        const response = await axios.get("/api/weather");
        setWeather(response.data.current);
        setForecast(response.data.forecast);
        setWeatherSource(response.data.source);
      } catch (err) {
        setErrorWeather(err.response?.data?.error || "Weather updates are temporarily unavailable");
      } finally {
        setLoadingWeather(false);
      }
    };

    fetchWeather();
  }, [weatherRetry]);

  // FAQ click handler
  const handleFaqClick = (faq) => {
    setChatMessages((prev) => [
      ...prev,
      { type: "question", text: faq.question },
    ]);

    const relatedEntry = chatbotEntries.find(
      (entry) =>
        entry.title.toLowerCase().includes(faq.answer.toLowerCase()) ||
        entry.category.toLowerCase().includes(faq.answer.toLowerCase())
    );

    if (relatedEntry) {
      setChatMessages((prev) => [
        ...prev,
        {
          type: "answer",
          text: `Contact: ${relatedEntry.title}\nHead: ${
            relatedEntry.head || "N/A"
          }\nDesignation: ${relatedEntry.designation || "N/A"}\nNumber: ${
            relatedEntry.contact
          }`,
        },
      ]);
    } else {
      setChatMessages((prev) => [
        ...prev,
        { type: "answer", text: faq.answer },
      ]);
    }
  };

  return (
    <div className="homepage-page">
      {/* Shared Header */}
      <Header />

      {/* Content */}
      <main id="main-content" className="homepage-content" tabIndex="-1">
        <Row className="homepage-main-row">
          {/* Welcome Description */}
          <Col md={4} className="homepage-description-col">
            <Card className="description-card">
              <Card.Body>
                <Card.Title as="h1" className="description-title">
                  Barangay services, in one place
                </Card.Title>
                <Card.Text className="description-text">
                  Report a concern, follow its progress, and share feedback with
                  Barangay 633. Find announcements, weather updates, and helpful
                  contact information below.
                </Card.Text>
              </Card.Body>
            </Card>
          </Col>

          {/* Quick Actions + Weather + Announcements */}
          <Col md={8} className="homepage-actions-col">
            {/* QUICK ACTIONS */}
            <section className="homepage-actions">
              <h2 className="section-title">Quick actions</h2>
              <Row className="g-3">
                <Col md={4}>
                  <Card className="action-card status-card h-100">
                    <Card.Body className="d-flex flex-column">
                      <Card.Title>Check Incident Status</Card.Title>
                      <Card.Text className="mb-3">
                        Track the status of your reported incidents and complaints
                      </Card.Text>
                      <Button
                        variant="success"
                        className="w-100 status-btn mt-auto"
                        onClick={handleCheckStatus}
                      >
                        Check Status
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>

                <Col md={4}>
                  <Card className="action-card h-100">
                    <Card.Body className="d-flex flex-column">
                      <Card.Title>Feedback</Card.Title>
                      <Card.Text className="mb-3">
                        Share your thoughts and suggestions with the barangay.
                      </Card.Text>
                      <Button
                        variant="primary"
                        className="mt-auto"
                        onClick={() => navigate("/feedback")}
                      >
                        Go to Feedback
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>

                <Col md={4}>
                  <Card className="action-card h-100">
                    <Card.Body className="d-flex flex-column">
                      <Card.Title>Report Incident</Card.Title>
                      <Card.Text className="mb-3">
                        Report incidents or complaints directly to barangay
                        officials.
                      </Card.Text>
                      <Button
                        variant="danger"
                        className="mt-auto"
                        onClick={() => navigate("/incident-reporting")}
                      >
                        Report Now
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
            </section>

            {/* Weather Section */}
            <section className="homepage-weather">
              <h2 className="section-title">Weather updates</h2>
              {loadingWeather ? (
                <Spinner animation="border" variant="primary" role="status">
                  <span className="visually-hidden">Loading weather updates</span>
                </Spinner>
              ) : errorWeather ? (
                <div role="status">
                  <p>{errorWeather}</p>
                  <Button variant="outline-primary" onClick={() => setWeatherRetry((count) => count + 1)}>Retry weather</Button>
                </div>
              ) : weather ? (
                <>
                  <Card className="weather-card mb-3">
                    <Card.Body>
                      <Card.Title>Current Weather</Card.Title>
                      <Card.Subtitle className="mb-2 text-muted">
                        {formatDateTime(weather.dateTime)}
                      </Card.Subtitle>
                      {weather.icon && (
                        <img
                          src={`https://openweathermap.org/img/wn/${weather.icon}@2x.png`}
                          alt=""
                          className="weather-icon"
                        />
                      )}
                      <Card.Text>
                        {weather.description}
                        <br />
                        Temperature: {Math.round(weather.temperatureC)}°C
                        <br />
                        Humidity: {weather.humidity}% | Wind: {weather.windMs} m/s
                      </Card.Text>
                    </Card.Body>
                  </Card>

                  <Row className="g-3">
                    {forecast.map((item, index) => (
                      <Col key={index} md={4}>
                        <Card className="forecast-card h-100">
                          <Card.Body>
                            <Card.Title>
                              {formatDateTime(item.dateTime)}
                            </Card.Title>
                            {item.icon && <img src={`https://openweathermap.org/img/wn/${item.icon}@2x.png`} alt="" className="forecast-icon" />}
                            <Card.Text>
                              {item.description}
                              <br />
                              Temp: {Math.round(item.temperatureC)}°C
                              <br />
                              Humidity: {item.humidity}% | Wind: {item.windMs} m/s
                            </Card.Text>
                          </Card.Body>
                        </Card>
                      </Col>
                    ))}
                  </Row>
                  <p className="mt-2 mb-0 text-muted">
                    Weather data by <a href={weatherSource === "Open-Meteo" ? "https://open-meteo.com/" : "https://openweathermap.org/"} target="_blank" rel="noreferrer">{weatherSource}</a>
                  </p>
                </>
              ) : (
                <p>Unable to load weather data.</p>
              )}
            </section>

            {/* Announcements */}
            <section className="homepage-announcements">
              <h2 className="section-title">Announcements</h2>
              {announcements.length === 0 ? (
                <p>No announcements available.</p>
              ) : (
                <Row className="g-3">
                  {announcements.map((a) => (
                    <Col md={4} key={a.id}>
                      <Card className="action-card announcement-card h-100">
                        <Card.Body>
                          <Card.Title>{a.title}</Card.Title>
                          <Card.Subtitle className="mb-2 text-muted">
                            {formatDateTime(a.date_posted)}
                          </Card.Subtitle>
                          <Card.Text>{a.content}</Card.Text>
                        </Card.Body>
                      </Card>
                    </Col>
                  ))}
                </Row>
              )}
            </section>
          </Col>
        </Row>
      </main>

      {/* Chatbot Floating Button */}
      <button
        type="button"
        className="chatbot-button"
        aria-label={chatOpen ? "Close barangay help" : "Open barangay help"}
        aria-controls="barangay-help"
        aria-expanded={chatOpen}
        onClick={() => setChatOpen((open) => !open)}
      >
        <i className="bi bi-chat-dots" aria-hidden="true" /> <span className="help-label">Help</span>
      </button>

      {/* Chatbot Window */}
      {chatOpen && (
        <section id="barangay-help" className="chatbot-window" aria-label="Barangay help">
          <div className="chatbot-heading">
            <h2>Barangay help</h2>
            <button type="button" className="chatbot-close" aria-label="Close help" onClick={() => setChatOpen(false)}>×</button>
          </div>
          <div className="chatbot-messages" aria-live="polite">
            {chatMessages.map((msg, index) => (
              <div key={index} className={`chat-message ${msg.type}`}>
                {msg.text}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* FAQs */}
          <div className="chatbot-faqs">
            <h3>Common questions</h3>
            {faqs && faqs.length > 0 ? (
              faqs.map((faq) => (
                <Button
                  key={faq.id}
                  variant="outline-primary"
                  size="sm"
                  className="faq-btn"
                  onClick={() => handleFaqClick(faq)}
                >
                  {faq.question}
                </Button>
              ))
            ) : (
              <p>No FAQs available.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

export default Homepage;
