import { useEffect, useMemo, useState } from "react";
import { Button, Card, Col, Form, Row, Spinner, Table } from "react-bootstrap";
import { Link, Navigate, useNavigate } from "react-router-dom";
import axios from "../apiClient";
import Body from "./body";
import "./UserManagement.css";
import { useToast } from "../components/toastContext";

function UserManagement() {
  const navigate = useNavigate();
  const toast = useToast();
  const role = localStorage.getItem("role");
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchUsers = async () => {
    try {
      setError("");
      const response = await axios.get("/api/users", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setUsers(response.data);
    } catch (err) {
      setError(err.response?.data?.error || "Unable to load users. Try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (role === "admin" || role === "superadmin") fetchUsers();
  }, [role]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users
      .filter((user) => !term || `${user.first_name} ${user.last_name} ${user.email} ${user.role}`.toLowerCase().includes(term))
      .sort((a, b) => {
        if (a.role === "superadmin" && b.role !== "superadmin") return -1;
        if (b.role === "superadmin" && a.role !== "superadmin") return 1;
        return a.last_name.localeCompare(b.last_name);
      });
  }, [users, search]);

  const deleteUser = async (user) => {
    if (!window.confirm(`Delete ${user.first_name} ${user.last_name}? This will remove the account.`)) return;
    try {
      const response = await axios.delete(`/api/users/${user.id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      toast.success(response.data.message || "User deleted.");
      await fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.error || "Unable to delete user.");
    }
  };

  if (role !== "admin" && role !== "superadmin") return <Navigate to="/home" replace />;

  return (
    <Body>
      <div className="user-management">
        <header className="user-header">
          <div>
            <h1>Manage users</h1>
            <p className="text-muted mb-0">Find residents and officials, or create a new account.</p>
          </div>
          <div className="user-header-actions">
            <Button as={Link} to="/user-management/new" variant="primary">Add resident</Button>
            {role === "superadmin" && <Button as={Link} to="/create-admin" variant="outline-primary">Add admin</Button>}
            <Button variant="outline-secondary" onClick={() => navigate(role === "superadmin" ? "/superadmin" : "/admin-dashboard")}>Dashboard</Button>
          </div>
        </header>

        <Row className="g-3 mb-4">
          {[
            { label: "All users", count: users.length },
            { label: "Residents", count: users.filter((user) => user.role === "resident").length },
            { label: "Admins", count: users.filter((user) => user.role === "admin").length },
          ].map((item) => (
            <Col key={item.label} sm={4}>
              <Card className="user-stat-card h-100"><Card.Body><span>{item.label}</span><strong>{item.count}</strong></Card.Body></Card>
            </Col>
          ))}
        </Row>

        <section className="user-list-section" aria-labelledby="user-list-title">
          <div className="list-header">
            <h2 id="user-list-title">User list</h2>
            <Form.Group className="user-search" controlId="user-search">
              <Form.Label className="visually-hidden">Search users</Form.Label>
              <Form.Control type="search" placeholder="Search name, email, or role" value={search} onChange={(event) => setSearch(event.target.value)} />
            </Form.Group>
          </div>
          {error && <p role="alert" className="alert alert-danger">{error} <Button variant="outline-danger" size="sm" onClick={fetchUsers}>Retry</Button></p>}
          {loading ? (
            <p role="status"><Spinner size="sm" className="me-2" />Loading users…</p>
          ) : !error && (
            <>
              <p className="table-scroll-hint">Scroll sideways to see all user details.</p>
              <Table striped hover responsive className="user-table">
                <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Phone</th><th>Position</th><th>Actions</th></tr></thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr><td colSpan="6" className="text-center">{search ? "No users match your search." : "No users yet."}</td></tr>
                  ) : filteredUsers.map((user) => {
                    const protectedUser = user.role === "superadmin" || (role !== "superadmin" && user.role !== "resident");
                    return (
                      <tr key={user.id}>
                        <td>{user.first_name} {user.last_name}</td>
                        <td>{user.email}</td>
                        <td className="text-capitalize">{user.role}</td>
                        <td>{user.phone || "—"}</td>
                        <td>{user.position || "—"}</td>
                        <td>
                          {protectedUser ? <span className="text-muted">Protected</span> : (
                            <div className="user-row-actions">
                              <Button as={Link} to={`/user-management/${user.id}/edit`} variant="outline-primary" size="sm" aria-label={`Edit ${user.first_name} ${user.last_name}`}>Edit</Button>
                              <Button variant="outline-danger" size="sm" onClick={() => deleteUser(user)} aria-label={`Delete ${user.first_name} ${user.last_name}`}>Delete</Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </>
          )}
        </section>
      </div>
    </Body>
  );
}

export default UserManagement;
