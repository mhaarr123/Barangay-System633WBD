import { useEffect, useState } from "react";
import { Alert, Button, Col, Form, Row, Spinner } from "react-bootstrap";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import axios from "../apiClient";
import Body from "./body";
import "./UserFormPage.css";
import { useToast } from "../components/toastContext";

const emptyForm = {
  firstName: "", lastName: "", email: "", role: "resident", password: "",
  age: "", gender: "", phone: "", address: "", civilStatus: "",
  religion: "", position: "",
};

function UserFormPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const currentRole = localStorage.getItem("role");
  const isEditing = Boolean(id);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(isEditing);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isEditing || (currentRole !== "admin" && currentRole !== "superadmin")) return;
    const loadUser = async () => {
      try {
        const response = await axios.get("/api/users", {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        const user = response.data.find((item) => String(item.id) === id);
        if (!user || user.role === "superadmin" || (currentRole !== "superadmin" && user.role !== "resident")) {
          setError("This user cannot be edited here.");
          setLoadFailed(true);
          return;
        }
        setForm({
          firstName: user.first_name || "", lastName: user.last_name || "",
          email: user.email || "", role: user.role, password: "",
          age: user.age ?? "", gender: user.gender || "", phone: user.phone || "",
          address: user.address || "", civilStatus: user.civil_status || "",
          religion: user.religion || "", position: user.position || "",
        });
      } catch (err) {
        setError(err.response?.data?.error || "Unable to load this user.");
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };
    loadUser();
  }, [id, isEditing, currentRole]);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const saveUser = async (event) => {
    event.preventDefault();
    setError("");
    const email = form.email.trim().toLowerCase();
    if (!email.endsWith("@gmail.com")) {
      setError("Use a Gmail address for this account.");
      return;
    }
    if (!isEditing && form.password.length < 12) {
      setError("The temporary password must be at least 12 characters.");
      return;
    }
    const payload = {
      firstName: form.firstName.trim(), lastName: form.lastName.trim(),
      email, role: form.role,
      age: form.age || null, gender: form.gender || null, phone: form.phone.trim() || null,
      address: form.address.trim() || null, civilStatus: form.civilStatus || null,
      religion: form.religion.trim() || null,
      position: form.role === "admin" ? (form.position.trim() || "Barangay Admin") : "Barangay Resident",
    };
    setSaving(true);
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
      const response = isEditing
        ? await axios.put(`/api/users/${id}`, payload, { headers })
        : await axios.post("/api/users/add", { ...payload, password: form.password, birthdate: null }, { headers });
      toast.success(response.data.message || (isEditing ? "User updated." : "User created."));
      navigate("/user-management");
    } catch (err) {
      setError(err.response?.data?.error || "Unable to save this user.");
    } finally {
      setSaving(false);
    }
  };

  if (currentRole !== "admin" && currentRole !== "superadmin") return <Navigate to="/home" replace />;
  if (!isEditing && searchParams.get("role") === "admin") return <Navigate to="/create-admin" replace />;

  return (
    <Body>
      <div className="user-form-page">
        <div className="user-form-intro">
          <Link to="/user-management">← Back to users</Link>
          <h1>{isEditing ? "Edit user" : "Add resident"}</h1>
          <p className="text-muted">{isEditing ? "Update the account details below." : "Create a resident account. The new user will change their temporary password at first sign-in."}</p>
        </div>
        {loading ? <p role="status"><Spinner size="sm" className="me-2" />Loading account…</p> : loadFailed ? <Alert variant="danger" role="alert">{error}</Alert> : (
          <Form className="user-form-card" onSubmit={saveUser}>
            {error && <Alert variant="danger" role="alert">{error}</Alert>}
            <h2>Account details</h2>
            <Row className="g-3">
              <Col md={6}><Form.Group controlId="user-first-name"><Form.Label>First name</Form.Label><Form.Control name="firstName" value={form.firstName} onChange={updateField} required autoComplete="given-name" /></Form.Group></Col>
              <Col md={6}><Form.Group controlId="user-last-name"><Form.Label>Last name</Form.Label><Form.Control name="lastName" value={form.lastName} onChange={updateField} required autoComplete="family-name" /></Form.Group></Col>
              <Col md={6}><Form.Group controlId="user-email"><Form.Label>Email</Form.Label><Form.Control type="email" name="email" value={form.email} onChange={updateField} required autoComplete="email" /><Form.Text>Gmail address required.</Form.Text></Form.Group></Col>
              {isEditing && <Col md={6}><Form.Group controlId="user-role"><Form.Label>Role</Form.Label><Form.Select name="role" value={form.role} onChange={updateField}><option value="resident">Resident</option>{currentRole === "superadmin" && <option value="admin">Admin</option>}</Form.Select></Form.Group></Col>}
              {!isEditing && <Col md={12}><Form.Group controlId="user-password"><Form.Label>Temporary password</Form.Label><Form.Control type="password" name="password" value={form.password} onChange={updateField} required minLength={12} autoComplete="new-password" /><Form.Text>At least 12 characters. The user must change it at first sign-in.</Form.Text></Form.Group></Col>}
              {form.role === "admin" && <Col md={12}><Form.Group controlId="user-position"><Form.Label>Position</Form.Label><Form.Control name="position" value={form.position} onChange={updateField} placeholder="Barangay Admin" /></Form.Group></Col>}
            </Row>

            <h2>Additional information <span>(optional)</span></h2>
            <Row className="g-3">
              <Col md={4}><Form.Group controlId="user-age"><Form.Label>Age</Form.Label><Form.Control type="number" min="1" max="120" name="age" value={form.age} onChange={updateField} /></Form.Group></Col>
              <Col md={4}><Form.Group controlId="user-gender"><Form.Label>Gender</Form.Label><Form.Select name="gender" value={form.gender} onChange={updateField}><option value="">Select</option><option value="Male">Male</option><option value="Female">Female</option></Form.Select></Form.Group></Col>
              <Col md={4}><Form.Group controlId="user-civil-status"><Form.Label>Civil status</Form.Label><Form.Select name="civilStatus" value={form.civilStatus} onChange={updateField}><option value="">Select</option><option value="Single">Single</option><option value="Married">Married</option></Form.Select></Form.Group></Col>
              <Col md={6}><Form.Group controlId="user-phone"><Form.Label>Phone</Form.Label><Form.Control type="tel" name="phone" value={form.phone} onChange={updateField} autoComplete="tel" /></Form.Group></Col>
              <Col md={6}><Form.Group controlId="user-religion"><Form.Label>Religion</Form.Label><Form.Control name="religion" value={form.religion} onChange={updateField} /></Form.Group></Col>
              <Col md={12}><Form.Group controlId="user-address"><Form.Label>Address</Form.Label><Form.Control name="address" value={form.address} onChange={updateField} autoComplete="street-address" /></Form.Group></Col>
            </Row>

            <div className="user-form-actions">
              <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving…" : isEditing ? "Save changes" : "Create resident"}</Button>
              <Button as={Link} to="/user-management" variant="outline-secondary">Cancel</Button>
            </div>
          </Form>
        )}
      </div>
    </Body>
  );
}

export default UserFormPage;
