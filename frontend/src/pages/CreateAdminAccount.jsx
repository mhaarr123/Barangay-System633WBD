import { useState } from "react";
import { Alert, Button, Col, Form, Row } from "react-bootstrap";
import { Link, Navigate, useNavigate } from "react-router-dom";
import axios from "../apiClient";
import Body from "./body";
import "./UserFormPage.css";
import "./CreateAdminAccount.css";
import { useToast } from "../components/toastContext";

function CreateAdminAccount() {
  const navigate = useNavigate();
  const toast = useToast();
  const role = localStorage.getItem("role");
  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", password: "",
    phone: "", address: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const createAdmin = async (event) => {
    event.preventDefault();
    setError("");
    const email = form.email.trim().toLowerCase();
    if (!email.endsWith("@gmail.com")) {
      setError("Use a Gmail address for this account.");
      return;
    }
    if (form.password.length < 12) {
      setError("The temporary password must be at least 12 characters.");
      return;
    }
    setSaving(true);
    try {
      const response = await axios.post("/api/users/add", {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email,
        password: form.password,
        role: "admin",
        position: "Barangay Admin",
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
      }, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      toast.success(response.data.message || "Admin account created.");
      navigate("/user-management");
    } catch (err) {
      setError(err.response?.data?.error || "Unable to create admin account.");
    } finally {
      setSaving(false);
    }
  };

  if (role !== "superadmin") return <Navigate to="/home" replace />;

  return (
    <Body>
      <div className="user-form-page admin-create-page">
        <div className="user-form-intro">
          <Link to="/user-management">← Back to users</Link>
          <span className="admin-create-label">Admin account</span>
          <h1>Create admin account</h1>
          <p className="text-muted">Give an official access to manage barangay services. They will change their temporary password at first sign-in.</p>
        </div>
        <Form className="user-form-card" onSubmit={createAdmin}>
          {error && <Alert variant="danger" role="alert">{error}</Alert>}
          <h2>Account details</h2>
          <Row className="g-3">
            <Col md={6}><Form.Group controlId="admin-first-name"><Form.Label>First name</Form.Label><Form.Control name="firstName" value={form.firstName} onChange={updateField} required autoComplete="given-name" /></Form.Group></Col>
            <Col md={6}><Form.Group controlId="admin-last-name"><Form.Label>Last name</Form.Label><Form.Control name="lastName" value={form.lastName} onChange={updateField} required autoComplete="family-name" /></Form.Group></Col>
            <Col md={12}><Form.Group controlId="admin-email"><Form.Label>Email</Form.Label><Form.Control type="email" name="email" value={form.email} onChange={updateField} required autoComplete="email" /><Form.Text>Gmail address required.</Form.Text></Form.Group></Col>
            <Col md={12}><Form.Group controlId="admin-password"><Form.Label>Temporary password</Form.Label><Form.Control type="password" name="password" value={form.password} onChange={updateField} required minLength={12} autoComplete="new-password" /><Form.Text>At least 12 characters. The admin must change it at first sign-in.</Form.Text></Form.Group></Col>
          </Row>
          <h2>Contact details <span>(optional)</span></h2>
          <Row className="g-3">
            <Col md={6}><Form.Group controlId="admin-phone"><Form.Label>Phone</Form.Label><Form.Control type="tel" name="phone" value={form.phone} onChange={updateField} autoComplete="tel" /></Form.Group></Col>
            <Col md={6}><Form.Group controlId="admin-address"><Form.Label>Address</Form.Label><Form.Control name="address" value={form.address} onChange={updateField} autoComplete="street-address" /></Form.Group></Col>
          </Row>
          <div className="user-form-actions">
            <Button type="submit" variant="primary" disabled={saving}>{saving ? "Creating admin…" : "Create admin"}</Button>
            <Button as={Link} to="/user-management" variant="outline-secondary">Cancel</Button>
          </div>
        </Form>
      </div>
    </Body>
  );
}

export default CreateAdminAccount;
