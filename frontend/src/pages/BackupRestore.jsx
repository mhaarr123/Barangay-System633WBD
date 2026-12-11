import React, { useEffect, useRef, useState } from "react";
import { Card, Button, Spinner, Alert, Badge } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import axios from "../apiClient";
import Body from "./body";
import "./BackupRestore.css";
import { useToast } from "../components/toastContext";

function BackupRestore() {
  const navigate = useNavigate();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState(null);
  const [elapsed, setElapsed] = useState({ backup: 0, restore: 0 });
  const [selectedFileSize, setSelectedFileSize] = useState(null);
  const [restoreDuration, setRestoreDuration] = useState(null);

  const backupStartRef = useRef(null);
  const restoreStartRef = useRef(null);
  const timerRef = useRef(null);

  const getAuthHeader = () => {
    const token = localStorage.getItem("token");
    return token ? `Bearer ${token}` : "";
  };

  useEffect(() => {
    const role = localStorage.getItem("role");
    if (role !== "superadmin") {
      toast.error("Access denied. Super Admins only.");
      navigate("/home");
    }
  }, [navigate, toast]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startTimer = (kind) => {
    if (timerRef.current) clearInterval(timerRef.current);
    const startRef = kind === "backup" ? backupStartRef : restoreStartRef;
    startRef.current = Date.now();
    timerRef.current = setInterval(() => {
      const now = Date.now();
      if (kind === "backup") setElapsed((e) => ({ ...e, backup: now - startRef.current }));
      else setElapsed((e) => ({ ...e, restore: now - startRef.current }));
    }, 100);
  };

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  };

  const formatDuration = (ms) => {
    if (ms == null) return "0.0s";
    if (ms < 1000) return `${(ms / 1000).toFixed(1)}s`;
    const secs = ms / 1000;
    if (secs < 60) return `${secs.toFixed(1)}s`;
    const mins = Math.floor(secs / 60);
    const rem = Math.round(secs % 60);
    return `${mins}m ${rem}s`;
  };

  const formatBytes = (bytes) => {
    if (bytes == null) return "-";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleBackToDashboard = () => {
    navigate("/superadmin");
  };

  const parseError = async (err) => {
    const data = err.response?.data;
    if (!data) return "Backup failed";
    if (typeof data === "string") return data;
    if (data instanceof Blob) {
      try {
        const text = await data.text();
        const parsed = JSON.parse(text);
        return parsed.error || "Backup failed";
      } catch {
        return "Backup failed";
      }
    }
    return data.error || "Backup failed";
  };

  const handleBackup = async () => {
    try {
      setError(null);
      setStatus(null);
      setRestoreDuration(null);
      setLoading(true);
      setElapsed({ backup: 0, restore: 0 });
      startTimer("backup");

      const res = await axios.post(
        "/api/backup",
        {},
        {
          headers: { Authorization: getAuthHeader() },
          responseType: "blob",
        }
      );

      const blob = new Blob([res.data], { type: "application/octet-stream" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "barangay_db.sql.enc";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      const finalMs = Date.now() - backupStartRef.current;
      stopTimer();
      setElapsed((e) => ({ ...e, backup: finalMs }));
      setStatus(`Encrypted backup downloaded successfully in ${formatDuration(finalMs)}.`);
    } catch (err) {
      console.error("Backup error:", err);
      stopTimer();
      setError(await parseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFileSize(file.size);

    try {
      setError(null);
      setStatus(null);
      setRestoreDuration(null);
      setLoading(true);
      setElapsed({ backup: 0, restore: 0 });
      startTimer("restore");

      const formData = new FormData();
      formData.append("file", file);

      const res = await axios.post("/api/backup/restore", formData, {
        headers: {
          Authorization: getAuthHeader(),
          "Content-Type": "multipart/form-data",
        },
      });

      const finalMs = Date.now() - restoreStartRef.current;
      stopTimer();
      setElapsed((e) => ({ ...e, restore: finalMs }));

      const serverMs = res.data?.durationMs;
      setRestoreDuration(serverMs ?? finalMs);
      setStatus(
        `Restore successful. Database rebuilt in ${formatDuration(serverMs ?? finalMs)}.`
      );
      e.target.value = "";
    } catch (err) {
      console.error("Restore error:", err);
      stopTimer();
      setError(err.response?.data?.error || "Restore failed");
    } finally {
      setLoading(false);
    }
  };

  if (import.meta.env.VITE_HOSTED_BACKEND === "true") {
    return <Body><div className="backup-restore-wrapper"><h1>Database backups</h1><Alert variant="info">Backups and restores for the hosted database are managed in the Supabase dashboard.</Alert><Button variant="outline-primary" onClick={handleBackToDashboard}>Back to Dashboard</Button></div></Body>;
  }

  return (
    <Body>
      <div className="backup-restore-wrapper">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="page-title">Backup and Restore (Encrypted)</h2>
          <Button variant="secondary" onClick={handleBackToDashboard}>
            Back to Dashboard
          </Button>
        </div>
        <p className="page-subtitle">
          Backup creates an encrypted <code>.sql.enc</code> file. Restore decrypts it
          temporarily and rebuilds the database.
        </p>

        <div className="backup-grid">
          <Card className="backup-card">
            <Card.Body>
              <div className="backup-card-header gradient-blue">
                <h4 className="card-title">1) Encrypted Backup</h4>
              </div>
              <p className="card-text">
                Generates <code>barangay_db.sql.enc</code> and downloads it. Plain SQL
                is deleted right after encryption.
              </p>

              {elapsed.backup > 0 && !loading && (
                <div className="timing-pill timing-success">
                  Last backup took <strong>{formatDuration(elapsed.backup)}</strong>
                </div>
              )}

              <Button
                variant="primary"
                className="w-100"
                onClick={handleBackup}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    Creating backup... {formatDuration(elapsed.backup)}
                  </>
                ) : (
                  "Create Encrypted Backup"
                )}
              </Button>
            </Card.Body>
          </Card>

          <Card className="backup-card">
            <Card.Body>
              <div className="backup-card-header gradient-orange">
                <h4 className="card-title">2) Encrypted Restore</h4>
              </div>
              <p className="card-text">
                Upload the encrypted file you downloaded earlier. Plain SQL exists only
                briefly on the server.
              </p>

              <input
                type="file"
                accept=".enc,.sql.enc"
                className="form-control"
                onChange={handleRestore}
                disabled={loading}
              />

              {selectedFileSize != null && (
                <div className="mt-2 d-flex align-items-center gap-2 flex-wrap">
                  <Badge bg="secondary">File size: {formatBytes(selectedFileSize)}</Badge>
                  {restoreDuration != null && (
                    <Badge bg="success">Restored in {formatDuration(restoreDuration)}</Badge>
                  )}
                </div>
              )}

              <div className="mt-3">
                <Button
                  variant="warning"
                  className="w-100"
                  disabled={loading}
                  onClick={() => {
                    const input = document.querySelector("input[type='file']");
                    if (input) input.click();
                  }}
                >
                  {loading ? (
                    <>
                      <Spinner animation="border" size="sm" className="me-2" />
                      Restoring... {formatDuration(elapsed.restore)}
                    </>
                  ) : (
                    "Choose Encrypted File"
                  )}
                </Button>
              </div>
            </Card.Body>
          </Card>
        </div>

        {error && <Alert variant="danger" className="mt-3">{error}</Alert>}
        {status && <Alert variant="success" className="mt-3">{status}</Alert>}

        <Alert variant="info" className="mt-3 backup-info">
          <strong>How long does a restore take?</strong> Restore time depends on file size and
          database volume. Small backups restore in seconds; large databases with many
          records may take a minute or more. The elapsed time is shown live during restore and
          reported after completion.
        </Alert>
      </div>
    </Body>
  );
}

export default BackupRestore;
