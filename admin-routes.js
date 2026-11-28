// Owner-only moderation dashboard. Access is controlled by ADMIN_USER_IDS,
// a comma-separated allowlist of numeric user IDs in the server environment.
function registerAdminRoutes({ app, supabase, authMiddleware }) {
  const adminIds = new Set(
    String(process.env.ADMIN_USER_IDS || "")
      .split(",").map(value => value.trim()).filter(Boolean)
  );
  function requireAdmin(req, res, next) {
    if (!adminIds.size) {
      return res.status(503).json({ error: "Admin dashboard is not configured. Set ADMIN_USER_IDS in the server environment." });
    }
    if (!adminIds.has(String(req.user && req.user.id))) {
      return res.status(403).json({ error: "Administrator access required." });
    }
    next();
  }

  app.get("/api/admin/overview", authMiddleware, requireAdmin, async (req, res) => {
    try {
      const tables = ["users", "messages", "social_posts", "user_statuses", "social_follows", "user_reports", "social_post_reports"];
      const counts = await Promise.all(tables.map(async table => {
        const result = await supabase.from(table).select("*", { count: "exact", head: true });
        if (result.error) {
          if (["42P01", "PGRST205", "PGRST204"].includes(String(result.error.code || ""))) return [table, null];
          throw result.error;
        }
        return [table, result.count || 0];
      }));
      res.json({ success: true, counts: Object.fromEntries(counts) });
    } catch (error) {
      console.error("ADMIN OVERVIEW:", { code: error.code, message: error.message });
      res.status(500).json({ error: "Could not load dashboard statistics." });
    }
  });

  app.get("/api/admin/reports", authMiddleware, requireAdmin, async (req, res) => {
    try {
      const [users, posts] = await Promise.all([
        supabase.from("user_reports").select("id,reporter_id,reported_user_id,reason,details,status,created_at").order("created_at", { ascending: false }).limit(100),
        supabase.from("social_post_reports").select("id,post_id,reporter_id,reported_user_id,reason,status,created_at").order("created_at", { ascending: false }).limit(100)
      ]);
      for (const result of [users, posts]) {
        if (result.error && !["42P01", "PGRST205", "PGRST204"].includes(String(result.error.code || ""))) throw result.error;
      }
      res.json({
        success: true,
        userReports: users.error ? [] : (users.data || []).map(row => ({ ...row, type: "user" })),
        postReports: posts.error ? [] : (posts.data || []).map(row => ({ ...row, type: "post" }))
      });
    } catch (error) {
      console.error("ADMIN REPORTS:", { code: error.code, message: error.message });
      res.status(500).json({ error: "Could not load moderation reports." });
    }
  });

  app.patch("/api/admin/reports/:type/:id", authMiddleware, requireAdmin, async (req, res) => {
    const type = String(req.params.type || "");
    const id = Number(req.params.id);
    const status = String(req.body.status || "");
    const table = type === "user" ? "user_reports" : type === "post" ? "social_post_reports" : null;
    const allowed = type === "user"
      ? ["open", "reviewing", "resolved", "dismissed"]
      : ["pending", "reviewed", "dismissed", "actioned"];
    if (!table || !Number.isSafeInteger(id) || id < 1 || !allowed.includes(status)) {
      return res.status(400).json({ error: "Invalid report update." });
    }
    try {
      const { data, error } = await supabase.from(table).update({ status }).eq("id", id).select("id,status").single();
      if (error) throw error;
      res.json({ success: true, report: data });
    } catch (error) {
      console.error("ADMIN REPORT UPDATE:", { code: error.code, message: error.message });
      res.status(500).json({ error: "Could not update report status." });
    }
  });
}
module.exports = { registerAdminRoutes };
