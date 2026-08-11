export function auditLog(action, req, extra = {}) {
  const actor = req.user ? `${req.user.id}:${req.user.role}` : "anonymous";
  const details = Object.keys(extra).length ? ` ${JSON.stringify(extra)}` : "";
  console.log(
    `[AUDIT] ${new Date().toISOString()} action=${action} actor=${actor} ip=${req.ip}${details}`
  );
}

