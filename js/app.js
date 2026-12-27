/* ==========================================================================
   Smart Campus Platform — Classic Interactive Prototype (HTML/CSS/JS)
   Covers all 15 Web Dashboard screens + 6 Student PWA + 7 Lecturer PWA
   ========================================================================== */

(function () {
  "use strict";

  const state = {
    data: JSON.parse(JSON.stringify(window.SMART_CAMPUS_DATA)),
    currentUser: null, // object from state.data.users
    route: "/login",
    qaOpen: false,
    viewOverride: "normal", // normal | loading | empty | error
    mobileFrame: false,
    mobileMenuOpen: false,
    flashNotice: null, // { type: 'ok'|'warn'|'err'|'info', title, text }
    cmdCounter: 8,
    alertCounter: 4,
    auditCounter: 5,
    attemptCounter: 12,
    filters: {
      attSession: "ALL",
      attStatus: "ALL",
      alertType: "ALL",
      reportType: "attendance"
    }
  };

  function nowISO() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}+03:00`;
  }

  function shortTime(iso) {
    if (!iso) return "—";
    const m = iso.match(/T(\d{2}:\d{2})/);
    const d = iso.match(/^(\d{4}-\d{2}-\d{2})/);
    if (d && m) return `${d[1]} ${m[1]}`;
    return iso;
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function addAudit(actor, action, target, result, detail) {
    const id = `AUD-${String(state.auditCounter++).padStart(3, "0")}`;
    state.data.auditLogs.unshift({
      id, actor, action, target, result, detail, timestamp: nowISO()
    });
  }

  function setFlash(type, title, text) {
    state.flashNotice = { type, title, text };
  }

  function clearFlash() {
    state.flashNotice = null;
  }

  /* ---------- RBAC Route Guards (Simulated FastAPI Server Enforcement) ---------- */
  function getDefaultRoute(roleCode) {
    if (roleCode === "STU") return "/stu/home";
    if (roleCode === "LEC") return "/lec/home";
    if (roleCode === "SCH") return "/academic/schedules";
    return "/dashboard";
  }

  function canAccessRoute(user, route) {
    if (route === "/login") return true;
    if (!user) return false;
    const r = user.role_code;

    if (route.startsWith("/stu/")) return r === "STU";
    if (route.startsWith("/lec/")) return r === "LEC";

    if (route === "/dashboard") return ["ADM", "LAB", "MNT"].includes(r);
    if (route === "/admin/users" || route === "/admin/roles" || route === "/admin/cards" || route === "/settings") {
      return r === "ADM";
    }
    if (route === "/audit-logs") return r === "ADM" && !!user.can_view_audit;
    if (route === "/devices") return ["ADM", "MNT"].includes(r);
    if (route === "/units/classroom") return ["ADM", "MNT"].includes(r);
    if (route === "/units/lab") return ["ADM", "LAB", "MNT"].includes(r);
    if (route === "/units/water") return ["ADM", "MNT"].includes(r);
    if (route === "/academic/schedules") return ["ADM", "SCH"].includes(r);
    if (route === "/academic/attendance") return r === "ADM";
    if (route === "/alerts") return ["ADM", "LAB", "MNT"].includes(r);
    if (route === "/reports") return ["ADM", "LAB", "MNT"].includes(r);
    return false;
  }

  function buildUrl(route, roleOverride, mobileOverride) {
    const targetRoute = route || "/login";
    const roleUser = roleOverride !== undefined ? roleOverride : (state.currentUser ? state.currentUser.username : null);
    const useMobile = mobileOverride !== undefined ? mobileOverride : state.mobileFrame;
    const parts = [];
    if (roleUser && targetRoute !== "/login") {
      parts.push("role=" + encodeURIComponent(roleUser));
    }
    if (useMobile && targetRoute !== "/login") {
      parts.push("mobile=1");
    }
    parts.push("page=" + targetRoute);
    return "?" + parts.join("&");
  }

  function syncBrowserUrl(route) {
    const nextUrl = buildUrl(route);
    try {
      const current = window.location.search + window.location.hash;
      if (current !== nextUrl) {
        window.history.pushState({ route }, "", nextUrl);
      }
    } catch (_err) {
      // Safe fallback on restricted file:// origins
    }
  }

  function navigate(route, keepFlash) {
    if (!keepFlash) clearFlash();
    state.route = route;
    state.mobileMenuOpen = false;
    syncBrowserUrl(route);
    render();
  }

  function loginAs(username) {
    const user = state.data.users.find((u) => u.username === username);
    if (!user) {
      setFlash("err", "فشل التحقق (401)", "بيانات الدخول غير صحيحة. يرجى التحقق والمحاولة مجددًا.");
      render();
      return;
    }
    if (!user.is_active) {
      addAudit(`${user.username} (${user.role_code})`, "auth.login", user.user_id, "401 Disabled", "محاولة دخول بحساب معطّل");
      setFlash("err", "الحساب معطّل (401)", "تم تعطيل هذا الحساب من قبل مسؤول النظام. لا يمكن تسجيل الدخول.");
      render();
      return;
    }
    state.currentUser = user;
    state.viewOverride = "normal";
    addAudit(`${user.username} (${user.role_code})`, "auth.login", user.user_id, "200 OK", "تسجيل دخول ناجح");
    navigate(getDefaultRoute(user.role_code));
  }

  function logout(reasonText) {
    if (state.currentUser) {
      addAudit(`${state.currentUser.username} (${state.currentUser.role_code})`, "auth.logout", state.currentUser.user_id, "200 OK", reasonText || "تسجيل خروج");
    }
    state.currentUser = null;
    state.viewOverride = "normal";
    if (reasonText) {
      setFlash("warn", "انتهت الجلسة (401 Unauthorized)", reasonText);
    }
    navigate("/login", !!reasonText);
  }

  /* ---------- Semantic Badge Helper (USA-NFR-06: Text + Symbol + Color) ---------- */
  function badge(type, symbol, label) {
    return `<span class="badge badge-${type}"><span aria-hidden="true">${symbol}</span> ${esc(label)}</span>`;
  }

  function renderFlash() {
    if (!state.flashNotice) return "";
    return `
      <div class="notice notice-${state.flashNotice.type}" role="alert">
        <div class="flex-between">
          <div>
            <div class="notice-title">${esc(state.flashNotice.title)}</div>
            <div>${esc(state.flashNotice.text)}</div>
          </div>
          <button type="button" class="btn btn-sm" data-action="dismiss-flash">إغلاق</button>
        </div>
      </div>
    `;
  }

  function renderOverrideState(pageTitle) {
    if (state.viewOverride === "loading") {
      return `
        <div class="state-box" role="status">
          <h3>جارٍ تحميل البيانات...</h3>
          <p>يتم جلب أحدث حالة معتمدة لشاشة «${esc(pageTitle)}» من خادم المنصة عبر REST (الهدف ≤ 3 ثوانٍ).</p>
          <button type="button" class="btn btn-sm" data-action="set-override" data-val="normal">العودة للعرض الطبيعي</button>
        </div>
      `;
    }
    if (state.viewOverride === "empty") {
      return `
        <div class="state-box">
          <h3>لا توجد بيانات متاحة حاليًا</h3>
          <p>تمت الاستجابة بنجاح (<code>200 OK</code>) دون سجلات مطابقة في شاشة «${esc(pageTitle)}» (حالة فراغ طبيعية مستقلة عن الخطأ).</p>
          <button type="button" class="btn btn-sm" data-action="set-override" data-val="normal">إعادة عرض البيانات</button>
        </div>
      `;
    }
    if (state.viewOverride === "error") {
      return `
        <div class="notice notice-err" role="alert">
          <div class="notice-title">! تعذّر تحميل البيانات من الخادم (خطأ اتصال / 500)</div>
          <div>لم يتم استلام استجابة صالحة من الخادم. لا تُعرض بيانات قديمة على أنها آنية. آخر مزامنة موثوقة: <span class="mono">${esc(state.data.meta.frappeSyncAt)}</span></div>
          <div class="mt-8">
            <button type="button" class="btn btn-sm" data-action="set-override" data-val="normal">إعادة المحاولة (REST)</button>
          </div>
        </div>
      `;
    }
    return null;
  }

  /* ---------- Command Execution Simulator (WTR-FR-07: 202 Pending -> Result) ---------- */
  function sendUnitCommand(deviceId, action, label) {
    const u = state.currentUser;
    const dev = state.data.devices[deviceId];
    if (!dev || !u) return;

    // RBAC check
    const isAdmAllowed = u.role_code === "ADM" && u.can_control_devices;
    const isLecAllowed = u.role_code === "LEC" && state.data.delegations.lecManualControlEnabled && dev.room_id === state.data.delegations.lecDelegatedRoom;
    if (!isAdmAllowed && !isLecAllowed) {
      addAudit(`${u.username} (${u.role_code})`, "command.send", `${deviceId} / ${action}`, "403 Forbidden", "محاولة تحكم يدوي دون صلاحية أو تفويض نشط");
      setFlash("err", "رفض الصلاحية (403 Forbidden)", "التحكم اليدوي غير متاح لهذا الحساب أو خارج نطاق الجلسة المعتمدة.");
      render();
      return;
    }

    // Pre-check 409 Conflict for known leak in server
    if (deviceId === "ESP-WTR-01" && action === "pump_on" && dev.leak_active) {
      addAudit(`${u.username} (${u.role_code})`, "command.send", `${deviceId} / ${action}`, "409 Conflict", "رفض مسبق من الخادم لوجود تسرب مياه نشط (leak_active)");
      setFlash("err", "تعارض حالة (409 Conflict)", "مُنع تشغيل المضخة بسبب وجود تسرب مياه نشط (leak_active) وفق قاعدة WTR-RULE-05.");
      render();
      return;
    }

    // Lab critical buzzer mute check
    if (deviceId === "ESP-LAB-01" && action === "buzzer_mute" && dev.safety_level === "critical") {
      addAudit(`${u.username} (${u.role_code})`, "command.send", `${deviceId} / ${action}`, "blocked", "رفض كتم المنبه أثناء استمرار مستوى الخطر الحرج");
      setFlash("err", "تم منع الأمر (blocked)", "لا يمكن كتم المنبه الصوتي أثناء استمرار مستوى الدخان في الحالة الحرجة (critical).");
      render();
      return;
    }

    const cmdId = `CMD-${String(state.cmdCounter++).padStart(2, "0")}`;
    const sentAt = nowISO();
    dev.pending_command = { command_id: cmdId, action, label, sent_at: sentAt };
    setFlash("warn", `تم قبول الطلب مؤقتًا (202 Accepted — ${cmdId})`, `تم إرسال أمر «${label}» وبانتظار تأكيد الوحدة (${deviceId}). لا يُعرض النجاح قبل وصول command.result.`);
    render();

    window.setTimeout(() => {
      const targetDev = state.data.devices[deviceId];
      if (!targetDev || !targetDev.pending_command || targetDev.pending_command.command_id !== cmdId) return;
      targetDev.pending_command = null;
      const occurredAt = nowISO();

      // Offline -> unconfirmed timeout
      if (!targetDev.online) {
        targetDev.last_command_result = {
          command_id: cmdId, status: "unconfirmed", reason: "timeout_offline",
          output: targetDev.output || targetDev.light_output || "unknown",
          occurred_at: occurredAt,
          note: "انقضت مهلة الانتظار دون تأكيد لانقطاع اتصال الوحدة — الحالة غير مؤكدة."
        };
        addAudit(`${u.username} (${u.role_code})`, "command.result", `${deviceId} / ${cmdId}`, "unconfirmed", "فقد الاتصال بعد إرسال الأمر؛ لم يصل تأكيد");
        setFlash("warn", `حالة غير مؤكدة (${cmdId})`, `لم يصل تأكيد تنفيذ «${label}» لانقطاع اتصال ${deviceId}. آخر تحديث موثوق: ${shortTime(targetDev.occurred_at)}.`);
        render();
        return;
      }

      // Water unit execution
      if (deviceId === "ESP-WTR-01") {
        if (targetDev.leak_active && action === "pump_on") {
          targetDev.output = "off";
          targetDev.pump_state = "LOCKED_LEAK";
          targetDev.last_command_result = {
            command_id: cmdId, status: "blocked", reason: "leak_active", output: "off",
            occurred_at: occurredAt, note: "رفضت الوحدة التشغيل محليًا بسبب التسرب (WTR-RULE-05)."
          };
          addAudit(`${u.username} (${u.role_code})`, "command.result", `${deviceId} / ${cmdId}`, "blocked (leak_active)", "منع محلي أثناء التسرب");
          setFlash("err", `منع محلي من الوحدة (${cmdId} — blocked)`, "رفضت وحدة المياه التشغيل لوجود تسرب نشط (leak_active) وأبقت خرج القيادة OFF.");
          render();
          return;
        }
        if (targetDev.pump_state === "SAFE_FAULT") {
          targetDev.output = "off";
          targetDev.last_command_result = {
            command_id: cmdId, status: "blocked", reason: "safe_fault", output: "off",
            occurred_at: occurredAt, note: "ممنوع التشغيل لوجود عطل في الحساس (SAFE_FAULT)."
          };
          addAudit(`${u.username} (${u.role_code})`, "command.result", `${deviceId} / ${cmdId}`, "blocked (safe_fault)", "منع وقائي بسبب عطل حساس");
          setFlash("err", `منع وقائي (${cmdId})`, "تعذّر التنفيذ؛ الوحدة في وضع الأمان الوقائي (SAFE_FAULT) حتى فحص الحساس.");
          render();
          return;
        }
        if (action === "pump_on") {
          if (targetDev.fill_pct >= 85) {
            targetDev.output = "off";
            targetDev.pump_state = "OFF";
            targetDev.last_command_result = {
              command_id: cmdId, status: "blocked", reason: "level_above_toff", output: "off",
              occurred_at: occurredAt, note: "الخزان بلغ الحد الأعلى (Toff)؛ بقي الخرج OFF."
            };
            setFlash("warn", `تم منع التشغيل (${cmdId})`, "مستوى الامتلاء بلغ الحد الأعلى المسموح (Toff)؛ بقي خرج المضخة متوقفًا.");
          } else {
            targetDev.control_mode = "MANUAL";
            targetDev.pump_state = "RUNNING";
            targetDev.output = "on";
            targetDev.occurred_at = occurredAt;
            targetDev.last_command_result = {
              command_id: cmdId, status: "executed", reason: "confirmed", output: "on",
              occurred_at: occurredAt, note: "تم تأكيد تشغيل خرج القيادة (ON). ملاحظة: لا يثبت التدفق المادي لعدم وجود حساس تدفق."
            };
            setFlash("ok", `تم تأكيد التنفيذ (${cmdId})`, "أكّدت الوحدة تشغيل خرج قيادة المضخة (output: on) في الوضع اليدوي (MANUAL).");
          }
        } else if (action === "pump_off") {
          targetDev.control_mode = "MANUAL";
          targetDev.pump_state = "OFF";
          targetDev.output = "off";
          targetDev.occurred_at = occurredAt;
          targetDev.last_command_result = {
            command_id: cmdId, status: "executed", reason: "confirmed", output: "off",
            occurred_at: occurredAt, note: "تم إيقاف خرج قيادة المضخة (OFF) مع بقاء الوضع MANUAL."
          };
          setFlash("ok", `تم تأكيد التنفيذ (${cmdId})`, "أكّدت الوحدة إيقاف خرج قيادة المضخة (output: off).");
        } else if (action === "mode_auto") {
          targetDev.control_mode = "AUTO";
          if (targetDev.fill_pct <= 25) {
            targetDev.pump_state = "RUNNING"; targetDev.output = "on";
          } else {
            targetDev.pump_state = "OFF"; targetDev.output = "off";
          }
          targetDev.occurred_at = occurredAt;
          targetDev.last_command_result = {
            command_id: cmdId, status: "executed", reason: "confirmed", output: targetDev.output,
            occurred_at: occurredAt, note: "تحوّل الوضع إلى AUTO مع إعادة تقييم شروط المستوى."
          };
          setFlash("ok", `تم تأكيد تبديل الوضع (${cmdId})`, "تم التحويل إلى الوضع الآلي (AUTO) وإعادة تقييم حالة المضخة.");
        } else if (action === "mode_manual") {
          targetDev.control_mode = "MANUAL";
          targetDev.pump_state = "OFF";
          targetDev.output = "off";
          targetDev.occurred_at = occurredAt;
          targetDev.last_command_result = {
            command_id: cmdId, status: "executed", reason: "confirmed", output: "off",
            occurred_at: occurredAt, note: "تم التحويل إلى الوضع اليدوي (MANUAL) مع إبقاء المضخة OFF دون أمر تشغيل نشط."
          };
          setFlash("ok", `تم تأكيد تبديل الوضع (${cmdId})`, "تم التحويل إلى الوضع اليدوي (MANUAL) والمضخة متوقفة بانتظار أمر صريح.");
        }
        addAudit(`${u.username} (${u.role_code})`, "command.result", `${deviceId} / ${cmdId}`, targetDev.last_command_result.status, targetDev.last_command_result.note);
        render();
        return;
      }

      // Classroom & Lab execution
      if (action === "light_on" || action === "light_off") {
        targetDev.control_mode = "manual";
        targetDev.light_output = action === "light_on" ? "on" : "off";
        targetDev.occurred_at = occurredAt;
        targetDev.last_command_result = {
          command_id: cmdId, status: "executed", reason: "output_confirmed", output: targetDev.light_output,
          occurred_at: occurredAt, note: "تأكيد مخرج المرحل فقط (Output Confirmation)."
        };
        setFlash("ok", `تم تأكيد تبديل مخرج الإنارة (${cmdId})`, `أصبح مخرج الإنارة (${targetDev.light_output}) في الوضع اليدوي.`);
      } else if (action === "set_mode_auto") {
        targetDev.control_mode = "auto";
        targetDev.occurred_at = occurredAt;
        targetDev.last_command_result = {
          command_id: cmdId, status: "executed", reason: "confirmed", output: targetDev.light_output,
          occurred_at: occurredAt, note: "تمت العودة للوضع التلقائي (auto)."
        };
        setFlash("ok", `تم تأكيد الوضع التلقائي (${cmdId})`, "عادت الإنارة إلى الأتمتة المحلية وفق الحركة والإضاءة الطبيعية.");
      } else if (action === "window_open" || action === "window_close") {
        targetDev.occurred_at = occurredAt;
        if (!targetDev.window_reed_ok) {
          targetDev.window_state = "unknown";
          targetDev.last_command_result = {
            command_id: cmdId, status: "unconfirmed", reason: "reed_switch_missing", output: action,
            occurred_at: occurredAt, note: "تم إرسال أمر المحرك، ولكن لم يتأكد وضع النافذة (CLS-FR-10)."
          };
          setFlash("warn", `لم يتأكد وضع النافذة (${cmdId} — unconfirmed)`, "تم تشغيل مخرج محرك Servo، ولكن لم تصل إشارة تأكيد من مفتاح Reed Switch؛ وُسمت الحالة بـ unknown.");
        } else {
          targetDev.window_state = action === "window_open" ? "open" : "closed";
          targetDev.last_command_result = {
            command_id: cmdId, status: "executed", reason: "confirmed", output: targetDev.window_state,
            occurred_at: occurredAt, note: "تطابقت حركة المحرك مع إشارة Reed Switch."
          };
          setFlash("ok", `تم تأكيد وضع النافذة (${cmdId})`, `حالة النافذة المؤكدة الآن: ${targetDev.window_state === "open" ? "مفتوحة (open)" : "مغلقة (closed)"}.`);
        }
      } else if (action === "buzzer_mute") {
        targetDev.buzzer_active = false;
        targetDev.occurred_at = occurredAt;
        targetDev.last_command_result = {
          command_id: cmdId, status: "executed", reason: "muted", output: "off",
          occurred_at: occurredAt, note: "تم كتم المنبه الصوتي بعد استقرار القراءة."
        };
        setFlash("ok", `تم كتم المنبه الصوتي (${cmdId})`, "أُوقف صوت التنبيه في المعمل مع بقاء سجل التنبيهات محفوظًا.");
      }
      addAudit(`${u.username} (${u.role_code})`, "command.result", `${deviceId} / ${cmdId}`, targetDev.last_command_result.status, targetDev.last_command_result.note);
      render();
    }, 900);
  }

  /* ---------- Top Header & Collapsible QA Simulator Bar ---------- */
  function renderTopbar() {
    const u = state.currentUser;
    const isPwa = u && (u.role_code === "STU" || u.role_code === "LEC");
    return `
      <header class="topbar">
        <div class="topbar-brand">
          ${u && !isPwa ? `<button type="button" class="btn btn-sm menu-toggle-btn" data-action="toggle-menu">القائمة</button>` : ""}
          <span class="topbar-title">منصة الحرم الجامعي الذكي</span>
          <span class="topbar-subtitle">${esc(state.data.meta.university)}</span>
        </div>
        <div class="topbar-actions">
          <button type="button" class="btn btn-sm" data-action="toggle-qa">${state.qaOpen ? "إخفاء أدوات الاختبار" : "أدوات الاختبار (QA)"}</button>
          ${isPwa ? `<button type="button" class="btn btn-sm" data-action="toggle-mobile-frame">${state.mobileFrame ? "عرض متجاوب عادي" : "معاينة شاشة هاتف (390px)"}</button>` : ""}
          ${u ? `
            <span class="user-meta">
              <strong>${esc(u.display_name)}</strong>
              <span class="mono">${esc(u.username)} / ${esc(u.role_code)}</span>
            </span>
            <a class="btn btn-sm" href="?page=/login" data-action="logout">تسجيل الخروج</a>
          ` : `<span class="text-muted">غير مسجل الدخول</span>`}
        </div>
      </header>
      ${renderQaBar()}
    `;
  }

  function renderQaBar() {
    const u = state.currentUser;
    return `
      <div class="qa-bar ${state.qaOpen ? "" : "hidden"}" aria-label="شريط محاكاة حالات الاختبار">
        <div class="qa-group">
          <span class="qa-label">تبديل الدور سريعًا:</span>
          ${Object.values(state.data.roles).map((r) => `
            <a class="btn btn-sm ${u && u.role_code === r.code ? "btn-primary" : ""}" href="${buildUrl(getDefaultRoute(r.code), r.username)}" data-action="quick-login" data-user="${r.username}">${r.code}</a>
          `).join("")}
        </div>
        <div class="qa-group">
          <span class="qa-label">حالة الشاشة:</span>
          <button type="button" class="btn btn-sm ${state.viewOverride === "normal" ? "btn-primary" : ""}" data-action="set-override" data-val="normal">طبيعي</button>
          <button type="button" class="btn btn-sm ${state.viewOverride === "loading" ? "btn-primary" : ""}" data-action="set-override" data-val="loading">تحميل</button>
          <button type="button" class="btn btn-sm ${state.viewOverride === "empty" ? "btn-primary" : ""}" data-action="set-override" data-val="empty">فراغ</button>
          <button type="button" class="btn btn-sm ${state.viewOverride === "error" ? "btn-primary" : ""}" data-action="set-override" data-val="error">فشل تحميل</button>
          <button type="button" class="btn btn-sm btn-danger" data-action="sim-401">انتهاء جلسة (401)</button>
        </div>
        <div class="qa-group">
          <span class="qa-label">أحداث النظام:</span>
          <button type="button" class="btn btn-sm" data-action="sim-transfer">نقل قاعة RM-101→RM-102</button>
          <button type="button" class="btn btn-sm" data-action="sim-leak">تسرب WTR-01</button>
          <button type="button" class="btn btn-sm" data-action="sim-smoke">دخان حرج LAB-01</button>
          <button type="button" class="btn btn-sm" data-action="sim-offline-wtr">قطع اتصال WTR-01</button>
        </div>
      </div>
    `;
  }

  /* ---------- Sidebar Navigation (Web Dashboard) ---------- */
  function renderSidebar() {
    const u = state.currentUser;
    if (!u) return "";
    const activeAlerts = getScopedAlerts().filter((a) => a.review_status === "active").length;

    const groups = [
      {
        title: "الوصول والإدارة",
        items: [
          { route: "/dashboard", label: "لوحة المعلومات الرئيسية" },
          { route: "/admin/users", label: "إدارة المستخدمين" },
          { route: "/admin/roles", label: "إدارة الصلاحيات" },
          { route: "/admin/cards", label: "إدارة البطاقات (RFID)" }
        ]
      },
      {
        title: "التجهيزات والوحدات",
        items: [
          { route: "/devices", label: "إدارة الأجهزة والتشخيص" },
          { route: "/units/classroom", label: "القاعة الذكية (CLS-01)" },
          { route: "/units/lab", label: "المعمل الذكي (LAB-01)" },
          { route: "/units/water", label: "وحدة المياه (WTR-01)" }
        ]
      },
      {
        title: "الشؤون الأكاديمية",
        items: [
          { route: "/academic/schedules", label: "عرض الجداول والقاعات" },
          { route: "/academic/attendance", label: "إدارة ومتابعة الحضور" }
        ]
      },
      {
        title: "المتابعة والتدقيق",
        items: [
          { route: "/alerts", label: "التنبيهات والإشعارات", count: activeAlerts },
          { route: "/reports", label: "التقارير" },
          { route: "/audit-logs", label: "سجل العمليات والتدقيق" },
          { route: "/settings", label: "إعدادات النظام" }
        ]
      }
    ];

    let html = `<aside class="sidebar ${state.mobileMenuOpen ? "open" : ""}" aria-label="التنقل الرئيسي">`;
    groups.forEach((g) => {
      const visible = g.items.filter((i) => canAccessRoute(u, i.route));
      if (!visible.length) return;
      html += `<div class="nav-section"><div class="nav-section-title">${g.title}</div><ul class="nav-list">`;
      visible.forEach((item) => {
        const active = state.route === item.route ? "active" : "";
        html += `
          <li>
            <a class="nav-link ${active}" href="${buildUrl(item.route)}" data-nav="${item.route}">
              <span>${item.label}</span>
              ${item.count ? `<span class="nav-count">${item.count}</span>` : ""}
            </a>
          </li>
        `;
      });
      html += `</ul></div>`;
    });
    html += `</aside>`;
    return html;
  }

  function getScopedAlerts() {
    const u = state.currentUser;
    if (!u) return [];
    if (u.role_code === "ADM") return state.data.alerts;
    if (u.role_code === "LAB") return state.data.alerts.filter((a) => a.room_id === "LAB-101" || a.type === "smoke");
    if (u.role_code === "MNT") return state.data.alerts.filter((a) => a.type === "connection" || a.type === "sensor_fault" || a.type === "leak");
    return [];
  }

  /* ==========================================================================
     SCREEN 1: LOGIN (/login)
     ========================================================================== */
  function renderLogin() {
    return `
      <div class="login-wrap">
        ${renderFlash()}
        <div class="login-box">
          <div class="login-header">
            <h1>تسجيل الدخول إلى المنصة</h1>
            <p class="text-muted">بوابة الوصول الموحّدة (<code>/login</code>) — يتم التوجيه تلقائيًا حسب الدور والصلاحيات في الخادم.</p>
          </div>

          <form id="login-form">
            <div class="form-row">
              <div class="form-field">
                <label for="login-username">اسم الدخول</label>
                <input type="text" id="login-username" name="username" value="admin01" required autocomplete="username">
              </div>
              <div class="form-field">
                <label for="login-password">كلمة المرور (حساب اختبار مقترح)</label>
                <input type="password" id="login-password" name="password" value="••••••••" required autocomplete="current-password">
              </div>
            </div>
            <button type="submit" class="btn btn-primary">دخول</button>
          </form>

          <hr class="divider">
          <h3>حسابات الاختبار المرجعية (المرجع المشترك — الإصدار 1.0)</h3>
          <p class="text-muted">حسابات اختبار مقترحة بلا كلمات مرور فعلية لتجربة صلاحيات الأدوار الستة وواجهات الهاتف (PWA):</p>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>الدور</th>
                  <th>الرمز</th>
                  <th>اسم الدخول</th>
                  <th>الواجهة</th>
                  <th>تجربة</th>
                </tr>
              </thead>
              <tbody>
                ${Object.values(state.data.roles).map((r) => `
                  <tr>
                    <td>${esc(r.name)}</td>
                    <td><code>${r.code}</code></td>
                    <td><code>${r.username}</code></td>
                    <td>${r.ui === "web" ? "لوحة التحكم (Web)" : "تطبيق الهاتف (PWA)"}</td>
                    <td><a class="btn btn-sm" href="${buildUrl(getDefaultRoute(r.code), r.username)}" data-action="quick-login" data-user="${r.username}">دخول كـ ${r.code}</a></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     403 FORBIDDEN VIEW (Direct URL Enforcement)
     ========================================================================== */
  function renderForbidden(attemptedRoute) {
    const u = state.currentUser;
    return `
      <div class="page-header">
        <div>
          <h1>وصول مرفوض (403 Forbidden)</h1>
          <div class="page-meta">التحقق الإلزامي على مستوى الخادم (FastAPI RBAC)</div>
        </div>
      </div>
      <div class="notice notice-err" role="alert">
        <div class="notice-title">× لا تملك صلاحية الوصول إلى المسار المطلوب</div>
        <div>تم رفض الطلب المباشر للمسار <code>${esc(attemptedRoute)}</code> لدورك الحالي (<code>${esc(u.role_code)}</code>) دون عرض أي بيانات شخصية أو تشغيلية خارج نطاقك، وتم توثيق المحاولة في سجل التدقيق.</div>
      </div>
      <a class="btn btn-primary" href="${buildUrl(getDefaultRoute(u.role_code))}" data-nav="${getDefaultRoute(u.role_code)}">العودة إلى صفحتك الرئيسية</a>
    `;
  }

  /* ==========================================================================
     SCREEN 2: DASHBOARD (/dashboard)
     ========================================================================== */
  function renderDashboard() {
    const override = renderOverrideState("لوحة المعلومات الرئيسية");
    if (override) return override;

    const u = state.currentUser;
    const devs = Object.values(state.data.devices);
    const onlineCount = devs.filter((d) => d.online).length;
    const alerts = getScopedAlerts();
    const activeAlerts = alerts.filter((a) => a.review_status === "active");
    const activeSessions = state.data.sessions.filter((s) => s.state === "active").length;

    return `
      <div class="page-header">
        <div>
          <h1>لوحة المعلومات الرئيسية</h1>
          <div class="page-meta">ملخص الحالة التشغيلية — آخر مزامنة مع المصدر الأكاديمي: <code>${esc(state.data.meta.frappeSyncAt)}</code></div>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-sm" data-action="refresh-rest">تحديث يدوي (REST)</button>
        </div>
      </div>

      ${renderFlash()}

      <div class="summary-strip" aria-label="ملخص الأرقام الفعلية">
        <div class="summary-item">
          <span class="summary-label">الوحدات المتصلة</span>
          <span class="summary-value">${onlineCount} / ${devs.length}</span>
          <span class="summary-note">ESP-CLS-01 · ESP-LAB-01 · ESP-WTR-01</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">التنبيهات النشطة (ضمن نطاقك)</span>
          <span class="summary-value">${activeAlerts.length}</span>
          <span class="summary-note">إجمالي السجل المحفوظ: ${alerts.length}</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">الجلسات الفعالة بالجدول</span>
          <span class="summary-value">${activeSessions}</span>
          <span class="summary-note">المصدر: Frappe Education</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">التحديث المباشر (WebSocket)</span>
          <span class="summary-value">${state.data.meta.wsConnected ? "متصل" : "منقطع"}</span>
          <span class="summary-note">6 قنوات أحداث مصفّاة حسب الدور</span>
        </div>
      </div>

      <div class="section-block">
        <div class="section-header">
          <h2>حالة الوحدات الفيزيائية الثلاث</h2>
          <span class="text-muted">بيانات حيّة مقترنة بطابع الوقت <code>occurred_at</code></span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>الوحدة</th>
                <th>المتحكم والموقع</th>
                <th>الاتصال</th>
                <th>ملخص الحالة الحالية</th>
                <th>آخر تحديث موثوق</th>
                <th>إجراء</th>
              </tr>
            </thead>
            <tbody>
              ${devs.filter((d) => u.role_code !== "LAB" || d.unit_id === "LAB-01").map((d) => {
                let summary = "";
                if (d.unit_id === "CLS-01") {
                  summary = `الحرارة ${d.dht_ok ? d.temperature_c + "°C" : "قراءة غير صالحة"} | الإنارة: ${d.light_output} (${d.control_mode}) | النافذة: ${d.window_state}`;
                } else if (d.unit_id === "LAB-01") {
                  summary = `مستوى السلامة: ${d.safety_level} | الدخان: ${d.smoke_raw} | Buzzer: ${d.buzzer_active ? "مفعّل" : "متوقف"}`;
                } else {
                  summary = `الامتلاء: ${d.level_sensor_ok ? d.fill_pct + "%" : "غير صالح"} | الوضع: ${d.control_mode} | المضخة: ${d.pump_state} (خرج: ${d.output})`;
                }
                const targetRoute = d.unit_id === "CLS-01" ? "/units/classroom" : d.unit_id === "LAB-01" ? "/units/lab" : "/units/water";
                return `
                  <tr>
                    <td><strong>${esc(d.name)}</strong><br><code>${d.unit_id}</code></td>
                    <td><code>${d.device_id}</code><br><span class="text-muted">${d.room_id}</span></td>
                    <td>${d.online ? badge("ok", "✓", "متصل") : badge("err", "×", "غير متصل")}</td>
                    <td>${esc(summary)}</td>
                    <td><code>${shortTime(d.occurred_at)}</code></td>
                    <td><a class="btn btn-sm" href="${buildUrl(targetRoute)}" data-nav="${targetRoute}">فتح الوحدة</a></td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="section-block">
        <div class="section-header">
          <h2>آخر التنبيهات ضمن نطاقك</h2>
          <a class="btn btn-sm" href="${buildUrl('/alerts')}" data-nav="/alerts">عرض سجل التنبيهات كاملًا</a>
        </div>
        <div class="section-body">
          ${activeAlerts.length === 0 ? `<p class="text-muted">لا توجد تنبيهات نشطة حاليًا.</p>` : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>المعرّف</th>
                    <th>الشدة</th>
                    <th>التنبيه والموقع</th>
                    <th>وقت الحدث</th>
                    <th>إجراء</th>
                  </tr>
                </thead>
                <tbody>
                  ${activeAlerts.map((a) => `
                    <tr>
                      <td><code>${a.alert_id}</code></td>
                      <td>${a.severity === "critical" ? badge("err", "!", "حرج") : badge("warn", "▲", "تحذير")}</td>
                      <td><strong>${esc(a.title)}</strong><div class="text-muted">${esc(a.message)}</div></td>
                      <td><code>${shortTime(a.occurred_at)}</code></td>
                      <td><a class="btn btn-sm" href="${buildUrl(a.target_route)}" data-nav="${a.target_route}">معاينة الوحدة</a></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     SCREEN 3: USER MANAGEMENT (/admin/users)
     ========================================================================== */
  function renderUsers() {
    const override = renderOverrideState("إدارة المستخدمين");
    if (override) return override;

    return `
      <div class="page-header">
        <div>
          <h1>إدارة المستخدمين</h1>
          <div class="page-meta">إنشاء الحسابات وتعيين الأدوار والتعطيل دون حذف نهائي (<code>USR-RULE-01</code> إلى <code>05</code>)</div>
        </div>
      </div>

      ${renderFlash()}

      <div class="section-block">
        <div class="section-header"><h2>إضافة حساب مستخدم جديد</h2></div>
        <div class="section-body">
          <form id="add-user-form">
            <div class="form-row">
              <div class="form-field">
                <label for="new-username">اسم الدخول</label>
                <input type="text" id="new-username" required placeholder="مثال: student02">
              </div>
              <div class="form-field">
                <label for="new-display">الاسم المعروض</label>
                <input type="text" id="new-display" required placeholder="الاسم الكامل">
              </div>
              <div class="form-field">
                <label for="new-role">الدور الوظيفي (RBAC)</label>
                <select id="new-role">
                  ${Object.values(state.data.roles).map((r) => `<option value="${r.code}">${r.code} — ${r.name}</option>`).join("")}
                </select>
              </div>
              <div class="form-field">
                <label for="new-ext">الربط الأكاديمي (اختياري)</label>
                <input type="text" id="new-ext" placeholder="EDU-STU-2026-00002">
              </div>
              <div>
                <button type="submit" class="btn btn-primary">إنشاء الحساب</button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <div class="section-block">
        <div class="section-header">
          <h2>سجل حسابات المنصة (${state.data.users.length})</h2>
          <span class="text-muted">يُعطّل الحساب (<code>is_active = false</code>) بدل الحذف حفاظًا على سجل التدقيق</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>المعرّف</th>
                <th>اسم الدخول</th>
                <th>الاسم المعروض</th>
                <th>الدور</th>
                <th>الربط الأكاديمي</th>
                <th>الحالة</th>
                <th>أذونات ADM الفرعية</th>
                <th>إجراء</th>
              </tr>
            </thead>
            <tbody>
              ${state.data.users.map((u) => `
                <tr>
                  <td><code>${u.user_id}</code></td>
                  <td><code>${esc(u.username)}</code></td>
                  <td>${esc(u.display_name)}</td>
                  <td><code>${u.role_code}</code></td>
                  <td><code>${esc(u.external_ref_id)}</code></td>
                  <td>${u.is_active ? badge("ok", "✓", "نشط") : badge("err", "×", "معطّل")}</td>
                  <td>
                    ${u.role_code === "ADM" ? `
                      <label style="display:block;font-size:12px;">
                        <input type="checkbox" data-action="toggle-adm-perm" data-uid="${u.user_id}" data-perm="can_control_devices" ${u.can_control_devices ? "checked" : ""}> تحكم يدوي (بإذن)
                      </label>
                      <label style="display:block;font-size:12px;">
                        <input type="checkbox" data-action="toggle-adm-perm" data-uid="${u.user_id}" data-perm="can_view_audit" ${u.can_view_audit ? "checked" : ""}> سجل التدقيق (بإذن)
                      </label>
                    ` : `<span class="text-muted">—</span>`}
                  </td>
                  <td>
                    <button type="button" class="btn btn-sm ${u.is_active ? "btn-danger" : ""}" data-action="toggle-user-active" data-uid="${u.user_id}">
                      ${u.is_active ? "تعطيل" : "إعادة تفعيل"}
                    </button>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     SCREEN 4: ROLES & PERMISSIONS (/admin/roles)
     ========================================================================== */
  function renderRoles() {
    const override = renderOverrideState("إدارة الصلاحيات");
    if (override) return override;
    const d = state.data.delegations;

    return `
      <div class="page-header">
        <div>
          <h1>إدارة الصلاحيات (RBAC)</h1>
          <div class="page-meta">مصفوفة الصلاحيات المعتمدة وحالة التفويضات المعلّقة — التحقق الفعلي يُفرض على خادم FastAPI</div>
        </div>
      </div>

      ${renderFlash()}

      <div class="section-block">
        <div class="section-header"><h2>مصفوفة الصلاحيات الأولية بحسب الدور</h2></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>الوظيفة</th>
                <th>ADM</th>
                <th>SCH</th>
                <th>LEC</th>
                <th>STU</th>
                <th>LAB</th>
                <th>MNT</th>
              </tr>
            </thead>
            <tbody>
              ${state.data.rbacMatrix.map((row) => `
                <tr>
                  <td><strong>${esc(row.fn)}</strong></td>
                  <td>${esc(row.ADM)}</td>
                  <td>${esc(row.SCH)}</td>
                  <td>${esc(row.LEC)}</td>
                  <td>${esc(row.STU)}</td>
                  <td>${esc(row.LAB)}</td>
                  <td>${esc(row.MNT)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="section-block">
        <div class="section-header">
          <h2>التفويضات والقرارات المعلّقة (قيد الاعتماد)</h2>
          ${badge("warn", "▲", "قرارات معلّقة قبل التنفيذ")}
        </div>
        <div class="section-body">
          <table class="kv-table">
            <tr>
              <th>تحكم المحاضر اليدوي (LEC)</th>
              <td>
                <div class="flex-between">
                  <div>
                    <strong>الحالة الحالية:</strong> ${d.lecManualControlEnabled ? badge("ok", "✓", "مفعّل بتفويض مقيّد") : badge("warn", "▲", "معطّل افتراضيًا (معلّق)")}
                    <div class="help-text">مقيّد بالقاعة <code>${d.lecDelegatedRoom}</code> وللجلسة <code>${d.lecDelegatedSession}</code> فقط (أ. هدى بركات).</div>
                  </div>
                  <button type="button" class="btn btn-sm" data-action="toggle-lec-delegation">
                    ${d.lecManualControlEnabled ? "إيقاف التفويض (العودة للافتراضي)" : "تفعيل تفويض تجريبي للمحاضر"}
                  </button>
                </div>
              </td>
            </tr>
            <tr>
              <th>قفل التسرب اليدوي (Latching Lock)</th>
              <td>
                <div class="flex-between">
                  <div>
                    <strong>الحالة الحالية:</strong> ${d.latchingLockEnabled ? badge("info", "i", "يتطلب إعادة ضبط يدوي") : badge("warn", "▲", "قيد الاعتماد (غير مفعل تلقائيًا)")}
                    <div class="help-text">مقترح من مسار وحدة المياه: عدم السماح باستئناف الضخ بمجرد زوال التسرب قبل إعادة الضبط اليدوي.</div>
                  </div>
                  <button type="button" class="btn btn-sm" data-action="toggle-latching">
                    ${d.latchingLockEnabled ? "تعطيل المقترح" : "تجربة تفعيل المقترح"}
                  </button>
                </div>
              </td>
            </tr>
          </table>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     SCREEN 5: RFID CARDS (/admin/cards)
     ========================================================================== */
  function renderCards() {
    const override = renderOverrideState("إدارة البطاقات (RFID)");
    if (override) return override;

    return `
      <div class="page-header">
        <div>
          <h1>إدارة بطاقات التعريف (RFID)</h1>
          <div class="page-meta">ربط معرّف البطاقة (<code>card_uid</code>) بالطالب وإدارة دورة الحياة مع حفظ تاريخ الاستبدال (<code>CARD-RULE</code>)</div>
        </div>
      </div>

      ${renderFlash()}

      <div class="section-block">
        <div class="section-header"><h2>تسجيل أو ربط بطاقة جديدة</h2></div>
        <div class="section-body">
          <form id="add-card-form">
            <div class="form-row">
              <div class="form-field">
                <label for="card-uid">معرّف البطاقة (card_uid)</label>
                <input type="text" id="card-uid" required placeholder="مثال: 04A1008C" class="ltr">
              </div>
              <div class="form-field">
                <label for="card-stu">معرّف الطالب (student_id)</label>
                <input type="text" id="card-stu" required placeholder="مثال: STU-005">
              </div>
              <div class="form-field">
                <label for="card-name">اسم الطالب</label>
                <input type="text" id="card-name" required placeholder="الاسم الكامل">
              </div>
              <div>
                <button type="submit" class="btn btn-primary">تسجيل وربط البطاقة</button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <div class="section-block">
        <div class="section-header"><h2>سجل البطاقات (${state.data.cards.length})</h2></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>card_uid</th>
                <th>الطالب</th>
                <th>معرّف المصدر</th>
                <th>الحالة</th>
                <th>تاريخ الربط</th>
                <th>سجل التاريخ والاستبدال</th>
                <th>تغيير الحالة</th>
              </tr>
            </thead>
            <tbody>
              ${state.data.cards.map((c) => {
                const stBadge = c.status === "فعالة" ? badge("ok", "✓", c.status) : c.status === "مستبدلة" ? badge("info", "i", c.status) : badge("err", "×", c.status);
                return `
                  <tr>
                    <td><code>${esc(c.card_uid)}</code></td>
                    <td><strong>${esc(c.student_name)}</strong><br><code>${esc(c.student_id)}</code></td>
                    <td><code>${esc(c.frappe_student)}</code></td>
                    <td>${stBadge}</td>
                    <td><code>${shortTime(c.assigned_at)}</code></td>
                    <td>${esc(c.history)}</td>
                    <td>
                      <select data-action="change-card-status" data-uid="${esc(c.card_uid)}">
                        ${["فعالة", "موقوفة", "محظورة", "مفقودة", "مستبدلة"].map((st) => `<option value="${st}" ${c.status === st ? "selected" : ""}>${st}</option>`).join("")}
                      </select>
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     SCREEN 6: DEVICES & DIAGNOSTICS (/devices)
     ========================================================================== */
  function renderDevices() {
    const override = renderOverrideState("إدارة الأجهزة والتشخيص");
    if (override) return override;
    const devs = Object.values(state.data.devices);

    return `
      <div class="page-header">
        <div>
          <h1>إدارة الأجهزة والتشخيص</h1>
          <div class="page-meta">متابعة حالة الاتصال وربط القارئات بالمواقع (دون كشف أي بيانات شخصية للطلبة وفق <code>PRV-NFR</code>)</div>
        </div>
      </div>

      ${renderFlash()}

      <div class="section-block">
        <div class="section-header"><h2>الوحدات الثلاث المسجّلة في المنصة</h2></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>الوحدة</th>
                <th>المتحكم (device_id)</th>
                <th>الموقع (room_id)</th>
                <th>القارئ المرتبط</th>
                <th>حالة الاتصال</th>
                <th>آخر حدث (occurred_at)</th>
                <th>التشخيص والمحاكاة</th>
              </tr>
            </thead>
            <tbody>
              ${devs.map((d) => {
                const target = d.unit_id === "CLS-01" ? "/units/classroom" : d.unit_id === "LAB-01" ? "/units/lab" : "/units/water";
                return `
                  <tr>
                    <td><strong>${esc(d.name)}</strong><br><code>${d.unit_id}</code></td>
                    <td><code>${d.device_id}</code></td>
                    <td><code>${d.room_id}</code><br><span class="text-muted">${esc(d.room_label)}</span></td>
                    <td><code>${d.reader_id}</code></td>
                    <td>${d.online ? badge("ok", "✓", "متصل (online)") : badge("err", "×", "غير متصل (offline)")}</td>
                    <td><code>${shortTime(d.occurred_at)}</code></td>
                    <td class="flex-gap">
                      <a class="btn btn-sm" href="${buildUrl(target)}" data-nav="${target}">تفاصيل الوحدة</a>
                      <button type="button" class="btn btn-sm" data-action="toggle-device-online" data-dev="${d.device_id}">
                        ${d.online ? "محاكاة انقطاع" : "استعادة الاتصال"}
                      </button>
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="notice notice-info">
        <div class="notice-title">قواعد ربط القارئات بالمواقع</div>
        <div>يرتبط القارئ <code>RDR-CLS-01</code> بالموقع <code>RM-101</code>، ويرتبط <code>RDR-LAB-01</code> بالموقع <code>LAB-101</code>. القاعة <code>RM-102</code> قاعة نقل أكاديمية دون قارئ مادي، ولا ينتقل القارئ تلقائيًا عند نقل المحاضرة.</div>
      </div>
    `;
  }

  /* ==========================================================================
     SCREEN 7: SMART CLASSROOM (/units/classroom)
     ========================================================================== */
  function renderClassroom(embeddedForLec) {
    if (!embeddedForLec) {
      const override = renderOverrideState("القاعة الذكية (CLS-01)");
      if (override) return override;
    }
    const dev = state.data.devices["ESP-CLS-01"];
    const u = state.currentUser;
    const canControl = (u.role_code === "ADM" && u.can_control_devices) || (u.role_code === "LEC" && state.data.delegations.lecManualControlEnabled);
    const pending = !!dev.pending_command;
    const currentSess = state.data.sessions.find((s) => s.room_id === "RM-101" && s.state === "active");

    return `
      ${!embeddedForLec ? `
        <div class="page-header">
          <div>
            <h1>القاعة الذكية — <code>CLS-01</code> / <code>RM-101</code></h1>
            <div class="page-meta">المتحكم: <code>ESP-CLS-01</code> | القارئ: <code>RDR-CLS-01</code> | آخر تحديث: <code>${esc(dev.occurred_at)}</code></div>
          </div>
          <div class="page-actions">
            ${dev.online ? badge("ok", "✓", "متصل") : badge("err", "×", "غير متصل")}
            <button type="button" class="btn btn-sm" data-action="toggle-dht" data-dev="ESP-CLS-01">${dev.dht_ok ? "محاكاة عطل DHT22" : "إصلاح DHT22"}</button>
            <button type="button" class="btn btn-sm" data-action="toggle-reed" data-dev="ESP-CLS-01">${dev.window_reed_ok ? "محاكاة غياب Reed Switch" : "إصلاح Reed Switch"}</button>
          </div>
        </div>
        ${renderFlash()}
      ` : ""}

      ${!dev.online ? `
        <div class="notice notice-err">
          <div class="notice-title">× الجهاز غير متصل (offline)</div>
          <div>آخر تحديث موثوق في <code>${esc(dev.occurred_at)}</code>. الأوامر عن بُعد معطّلة مؤقتًا وتستمر الأتمتة المحلية الآمنة للإنارة داخل الوحدة.</div>
        </div>
      ` : ""}

      ${dev.pending_command ? `
        <div class="notice notice-warn">
          <div class="notice-title">▲ بانتظار تأكيد الوحدة (${esc(dev.pending_command.command_id)})</div>
          <div>تم إرسال الأمر «${esc(dev.pending_command.label)}» بحالة <code>202 pending</code> في <code>${shortTime(dev.pending_command.sent_at)}</code>.</div>
        </div>
      ` : ""}

      <div class="split-2">
        <div class="section-block">
          <div class="section-header"><h2>القراءات البيئية وحالة القاعة</h2></div>
          <table class="kv-table">
            <tr>
              <th>الجلسة الجارية في RM-101</th>
              <td>${currentSess ? `<strong>${esc(currentSess.course_name)}</strong> (<code>${currentSess.session_id}</code>)` : "لا توجد جلسة نشطة مطابقة"}</td>
            </tr>
            <tr>
              <th>درجة الحرارة (DHT22)</th>
              <td>${dev.dht_ok ? `<strong>${dev.temperature_c} °C</strong>` : `${badge("warn", "▲", "قراءة غير صالحة (NaN)")} <span class="text-muted">آخر عينة: ${dev.temperature_c} °C</span>`}</td>
            </tr>
            <tr>
              <th>الرطوبة النسبية (DHT22)</th>
              <td>${dev.dht_ok ? `<strong>${dev.humidity_pct} %</strong>` : badge("warn", "▲", "قراءة غير صالحة")}</td>
            </tr>
            <tr>
              <th>حساس الحركة (PIR)</th>
              <td>
                ${dev.motion ? badge("info", "i", "توجد حركة (true)") : badge("warn", "—", "سكون (false)")}
                <div class="help-text">مؤشر تشغيلي للإنارة فقط؛ لا يثبت حضور طالب ولا يثبت السكون خلو القاعة (<code>CLS-RULE-02</code>).</div>
              </td>
            </tr>
            <tr>
              <th>شدة الإضاءة (LDR)</th>
              <td><code>${dev.light_raw}</code> <span class="text-muted">(قيمة نسبية خام 0–4095 — دون وحدة Lux)</span></td>
            </tr>
            <tr>
              <th>مخرج الإنارة ووضع التشغيل</th>
              <td>${dev.light_output === "on" ? badge("ok", "✓", "تشغيل (on)") : badge("info", "—", "إطفاء (off)")} &nbsp; الوضع: <code>${dev.control_mode}</code></td>
            </tr>
            <tr>
              <th>حالة النافذة (Reed Switch)</th>
              <td>
                ${dev.window_state === "unknown"
                  ? badge("warn", "▲", "لم يتأكد وضع النافذة (unknown)")
                  : dev.window_state === "open"
                    ? badge("info", "i", "مفتوحة (open)")
                    : badge("ok", "✓", "مغلقة (closed)")}
                <div class="help-text">يُفرَّق بين تبدّل مخرج محرك Servo وبين التأكيد المادي عبر مفتاح Reed Switch (<code>CLS-FR-10</code>).</div>
              </td>
            </tr>
          </table>
        </div>

        <div class="section-block">
          <div class="section-header">
            <h2>أوامر التحكم اليدوي</h2>
            ${canControl ? badge("ok", "✓", "مصرّح") : badge("warn", "▲", "معطّل / قراءة فقط")}
          </div>
          <div class="section-body">
            ${!canControl ? `
              <div class="notice notice-warn">
                <div class="notice-title">التحكم اليدوي غير متاح لهذا الحساب</div>
                <div>${u.role_code === "LEC" ? "تحكم المحاضر اليدوي صلاحية معلّقة ومعطّلة افتراضيًا لحين اعتماد تفويض صريح مقيّد بالقاعة والجلسة." : "صلاحية دورك تقتصر على العرض والتشخيص فقط."}</div>
              </div>
            ` : ""}

            <div class="command-list">
              <div class="command-row">
                <div><strong>الإنارة النموذجية (5V DC)</strong><div class="command-desc">تأكيد مخرج المرحل فقط (<code>light_on / light_off</code>)</div></div>
                <div class="flex-gap">
                  <button type="button" class="btn btn-sm btn-primary" ${(!canControl || !dev.online || pending) ? "disabled" : ""} data-cmd-dev="ESP-CLS-01" data-cmd-act="light_on" data-cmd-lbl="تشغيل الإنارة">تشغيل</button>
                  <button type="button" class="btn btn-sm" ${(!canControl || !dev.online || pending) ? "disabled" : ""} data-cmd-dev="ESP-CLS-01" data-cmd-act="light_off" data-cmd-lbl="إطفاء الإنارة">إطفاء</button>
                  <button type="button" class="btn btn-sm" ${(!canControl || !dev.online || pending) ? "disabled" : ""} data-cmd-dev="ESP-CLS-01" data-cmd-act="set_mode_auto" data-cmd-lbl="الوضع التلقائي">تلقائي</button>
                </div>
              </div>

              <div class="command-row">
                <div><strong>النافذة النموذجية (Servo + Reed)</strong><div class="command-desc">تحريك ثم تحقق مادي عبر <code>Reed Switch</code></div></div>
                <div class="flex-gap">
                  <button type="button" class="btn btn-sm" ${(!canControl || !dev.online || pending) ? "disabled" : ""} data-cmd-dev="ESP-CLS-01" data-cmd-act="window_open" data-cmd-lbl="فتح النافذة">فتح</button>
                  <button type="button" class="btn btn-sm" ${(!canControl || !dev.online || pending) ? "disabled" : ""} data-cmd-dev="ESP-CLS-01" data-cmd-act="window_close" data-cmd-lbl="إغلاق النافذة">إغلاق</button>
                </div>
              </div>
            </div>

            ${dev.last_command_result ? `
              <hr class="divider">
              <div class="text-muted">
                <strong>آخر نتيجة أمر (<code>${dev.last_command_result.command_id}</code>):</strong>
                حالة <code>${dev.last_command_result.status}</code> — ${esc(dev.last_command_result.note)} (<code>${shortTime(dev.last_command_result.occurred_at)}</code>)
              </div>
            ` : ""}
          </div>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     SCREEN 8: SMART LAB (/units/lab)
     ========================================================================== */
  function renderLab() {
    const override = renderOverrideState("المعمل الذكي (LAB-01)");
    if (override) return override;

    const dev = state.data.devices["ESP-LAB-01"];
    const u = state.currentUser;
    const canControl = u.role_code === "ADM" && u.can_control_devices;
    const pending = !!dev.pending_command;

    const safetyBadges = {
      normal: badge("ok", "✓", "طبيعية (normal)"),
      warning: badge("warn", "▲", "تحذير أولي (warning)"),
      critical: badge("err", "!", "خطر نشط (critical)"),
      sensor_fault: badge("warn", "×", "عطل حساس (sensor_fault)")
    };

    return `
      <div class="page-header">
        <div>
          <h1>المعمل الذكي — <code>LAB-01</code> / <code>LAB-101</code></h1>
          <div class="page-meta">المتحكم: <code>ESP-LAB-01</code> | القارئ: <code>RDR-LAB-01</code> | آخر تحديث: <code>${esc(dev.occurred_at)}</code></div>
        </div>
        <div class="page-actions">
          ${safetyBadges[dev.safety_level]}
          <select data-action="set-lab-safety" aria-label="محاكاة حالة السلامة">
            <option value="normal" ${dev.safety_level === "normal" ? "selected" : ""}>محاكاة: طبيعية (normal)</option>
            <option value="warning" ${dev.safety_level === "warning" ? "selected" : ""}>محاكاة: تحذير أولي (warning)</option>
            <option value="critical" ${dev.safety_level === "critical" ? "selected" : ""}>محاكاة: خطر دخان حرج (critical)</option>
            <option value="sensor_fault" ${dev.safety_level === "sensor_fault" ? "selected" : ""}>محاكاة: عطل حساس MQ-2 (sensor_fault)</option>
          </select>
        </div>
      </div>

      ${renderFlash()}

      <div class="notice notice-info">
        <div class="notice-title">تنويه نطاق السلامة (SAF-RULE-05)</div>
        <div>منظومة رصد الدخان في المعمل تمثّل إنذارًا تجريبيًا أوليًا ضمن النموذج الأولي ولا تحل محل نظام كشف أو إطفاء حريق معتمد.</div>
      </div>

      ${dev.safety_level === "critical" ? `
        <div class="notice notice-err" role="alert">
          <div class="notice-title">! خطر نشط: رصد دخان في المعمل LAB-101</div>
          <div>تجاوز مؤشر الدخان العتبة الحرجة (<code>smoke_raw: ${dev.smoke_raw}</code>). المنبه الصوتي (Buzzer) مفعّل محليًا ومستقل عن الشبكة. وقت الحدث: <code>${esc(dev.occurred_at)}</code>.</div>
        </div>
      ` : dev.safety_level === "sensor_fault" ? `
        <div class="notice notice-warn" role="alert">
          <div class="notice-title">× عطل حساس الدخان (sensor_fault) — تنبيه صيانة مستقل</div>
          <div>القراءة غير صالحة (ثابتة عند <code>${dev.smoke_raw}</code>). لا تُصنَّف هذه الحالة كحريق؛ تتطلب فحصًا فنيًا لحساس MQ-2.</div>
        </div>
      ` : ""}

      <div class="split-2">
        <div class="section-block">
          <div class="section-header"><h2>مؤشرات السلامة والبيئة</h2></div>
          <table class="kv-table">
            <tr><th>مستوى السلامة (safety_level)</th><td>${safetyBadges[dev.safety_level]}</td></tr>
            <tr><th>مؤشر الدخان (MQ-2)</th><td><code>${dev.smoke_raw}</code> <span class="text-muted">(قيمة ADC خام 0–4095)</span></td></tr>
            <tr><th>المنبه الصوتي المحلي (Buzzer)</th><td>${dev.buzzer_active ? badge("err", "!", "مفعّل (true)") : badge("ok", "✓", "متوقف (false)")}</td></tr>
            <tr><th>الحرارة والرطوبة (DHT22)</th><td><strong>${dev.temperature_c} °C</strong> / <strong>${dev.humidity_pct} %</strong></td></tr>
            <tr><th>الحركة والإضاءة الخام</th><td>${dev.motion ? "حركة (true)" : "سكون (false)"} | <code>light_raw: ${dev.light_raw}</code></td></tr>
            <tr><th>الإنارة والنافذة</th><td>الإنارة: <code>${dev.light_output}</code> (${dev.control_mode}) | النافذة: <code>${dev.window_state}</code></td></tr>
          </table>
        </div>

        <div class="section-block">
          <div class="section-header">
            <h2>إجراءات التحكم والمتابعة</h2>
            ${canControl ? badge("ok", "✓", "تحكم بإذن") : badge("info", "i", u.role_code === "LAB" ? "متابعة تنبيهات فقط" : "تشخيص فقط")}
          </div>
          <div class="section-body">
            <div class="command-list">
              <div class="command-row">
                <div>
                  <strong>كتم المنبه الصوتي (<code>buzzer_mute</code>)</strong>
                  <div class="command-desc">يُرفض (<code>blocked</code>) إذا بقي مؤشر الدخان في حالة <code>critical</code> نشط.</div>
                </div>
                <button type="button" class="btn btn-sm" ${(!canControl || !dev.online || !dev.buzzer_active || dev.safety_level === "critical" || pending) ? "disabled" : ""} data-cmd-dev="ESP-LAB-01" data-cmd-act="buzzer_mute" data-cmd-lbl="كتم المنبه الصوتي">كتم المنبه</button>
              </div>
              <div class="command-row">
                <div><strong>الإنارة والنافذة (المعمل)</strong><div class="command-desc">مقصورة على مسؤول النظام بإذن (<code>ADM</code>)</div></div>
                <div class="flex-gap">
                  <button type="button" class="btn btn-sm" ${(!canControl || !dev.online || pending) ? "disabled" : ""} data-cmd-dev="ESP-LAB-01" data-cmd-act="light_on" data-cmd-lbl="تشغيل إنارة المعمل">تشغيل الإنارة</button>
                  <button type="button" class="btn btn-sm" ${(!canControl || !dev.online || pending) ? "disabled" : ""} data-cmd-dev="ESP-LAB-01" data-cmd-act="light_off" data-cmd-lbl="إطفاء إنارة المعمل">إطفاء الإنارة</button>
                  <button type="button" class="btn btn-sm" ${(!canControl || !dev.online || pending) ? "disabled" : ""} data-cmd-dev="ESP-LAB-01" data-cmd-act="window_open" data-cmd-lbl="فتح نافذة المعمل">فتح النافذة</button>
                </div>
              </div>
            </div>
            <hr class="divider">
            <a class="btn btn-sm" href="${buildUrl('/alerts')}" data-nav="/alerts">الانتقال إلى سجل تنبيهات المعمل للمراجعة</a>
          </div>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     SCREEN 9: WATER UNIT (/units/water)
     ========================================================================== */
  function renderWater() {
    const override = renderOverrideState("وحدة المياه التجريبية (WTR-01)");
    if (override) return override;

    const dev = state.data.devices["ESP-WTR-01"];
    const u = state.currentUser;
    const canControl = u.role_code === "ADM" && u.can_control_devices;
    const pending = !!dev.pending_command;
    const pumpBlocked = dev.pump_state === "LOCKED_LEAK" || dev.pump_state === "SAFE_FAULT" || dev.leak_active;

    const pumpBadges = {
      OFF: badge("info", "—", "متوقفة (OFF)"),
      RUNNING: badge("ok", "✓", "قيد الضخ (RUNNING)"),
      LOCKED_LEAK: badge("err", "!", "قفل تسرب محلي (LOCKED_LEAK)"),
      SAFE_FAULT: badge("warn", "×", "أمان وقائي — عطل حساس (SAFE_FAULT)")
    };

    return `
      <div class="page-header">
        <div>
          <h1>وحدة المياه التجريبية — <code>WTR-01</code> / <code>SITE-WTR-01</code></h1>
          <div class="page-meta">المتحكم: <code>ESP-WTR-01</code> | آخر تحديث موثوق: <code>${esc(dev.occurred_at)}</code></div>
        </div>
        <div class="page-actions">
          ${dev.online ? badge("ok", "✓", "متصل") : badge("err", "×", "غير متصل")}
          <button type="button" class="btn btn-sm" data-action="sim-leak">${dev.leak_active ? "محاكاة زوال التسرب" : "محاكاة تسرب (LOCKED_LEAK)"}</button>
          <button type="button" class="btn btn-sm" data-action="sim-wtr-fault">${dev.pump_state === "SAFE_FAULT" ? "إصلاح الحساس" : "محاكاة عطل حساس (SAFE_FAULT)"}</button>
        </div>
      </div>

      ${renderFlash()}

      ${dev.pump_state === "LOCKED_LEAK" ? `
        <div class="notice notice-err" role="alert">
          <div class="notice-title">! تنبيه تسرب مياه نشط — إيقاف محلي ومنع التشغيل (WTR-RULE-05)</div>
          <div>أوقفت الوحدة <code>ESP-WTR-01</code> المضخة محليًا دون الاعتماد على الشاشة أو الشبكة (<code>output: off</code>)، وتم تعطيل التشغيل الآلي واليدوي ما دام شرط التسرب قائمًا (<code>leak_active</code>).</div>
        </div>
      ` : dev.pump_state === "SAFE_FAULT" ? `
        <div class="notice notice-warn" role="alert">
          <div class="notice-title">× وضع الأمان الوقائي (SAFE_FAULT)</div>
          <div>تعذّر التحقق من سلامة حساس المستوى أو التسرب. تم إيقاف الأتمتة ومنع التشغيل اليدوي حتى الفحص (تُفصل هذه الحالة عن التسرب الفعلي <code>LOCKED_LEAK</code>).</div>
        </div>
      ` : ""}

      ${dev.pending_command ? `
        <div class="notice notice-warn">
          <div class="notice-title">▲ بانتظار تأكيد الوحدة (${esc(dev.pending_command.command_id)})</div>
          <div>تم قبول الطلب برمز <code>202 pending</code> — لا يُعرض نجاح التنفيذ قبل وصول <code>command.result</code> (<code>WTR-FR-07</code>).</div>
        </div>
      ` : ""}

      <div class="split-2">
        <div class="section-block">
          <div class="section-header"><h2>حالة الخزان والمضخة والتسرب</h2></div>
          <table class="kv-table">
            <tr>
              <th>نسبة امتلاء الخزان التقديرية</th>
              <td>
                ${dev.level_sensor_ok ? `
                  <strong>${dev.fill_pct}%</strong> <span class="text-muted">(نسبة ارتفاع تقديرية بين Dempty و Dfull)</span>
                  <div class="inline-meter"><div class="inline-meter-fill ${dev.fill_pct <= 25 ? "warn" : ""}" style="width:${dev.fill_pct}%"></div></div>
                ` : badge("warn", "×", "قراءة غير صالحة — عطل حساس المستوى")}
              </td>
            </tr>
            <tr><th>وضع التحكم (Control Mode)</th><td><code>${dev.control_mode}</code> <span class="text-muted">(مفصول صراحةً عن حالة المضخة)</span></td></tr>
            <tr><th>حالة المضخة (Pump State)</th><td>${pumpBadges[dev.pump_state]}</td></tr>
            <tr>
              <th>حالة خرج القيادة (Output State)</th>
              <td>
                <code>${dev.output}</code>
                <div class="help-text">يمثل الخرج الكهربائي لدائرة القيادة فقط، ولا يثبت التدفق المادي لعدم وجود حساس تدفق في النموذج الحالي.</div>
              </td>
            </tr>
            <tr><th>حالة التسرب (Leak Sensor)</th><td>${!dev.leak_sensor_ok ? badge("warn", "×", "تعذر التحقق من الحساس") : dev.leak_active ? badge("err", "!", "تسرب فعلي نشط (true)") : badge("ok", "✓", "لا يوجد تسرب (false)")}</td></tr>
            <tr><th>قفل إعادة الضبط اليدوي</th><td>${state.data.delegations.latchingLockEnabled ? "مفعّل (تجريبي)" : "قرار تصميمي قيد الاعتماد (غير مفعّل)"}</td></tr>
          </table>
        </div>

        <div class="section-block">
          <div class="section-header">
            <h2>التحكم اليدوي وتأكيد الأوامر (WTR-FR-07)</h2>
            ${canControl ? badge("ok", "✓", "بإذن ADM") : badge("info", "i", "تشخيص فقط")}
          </div>
          <div class="section-body">
            <div class="command-list">
              <div class="command-row">
                <div>
                  <strong>تبديل وضع التحكم</strong>
                  <div class="command-desc">الانتقال بين <code>AUTO</code> و <code>MANUAL</code></div>
                </div>
                <div class="flex-gap">
                  <button type="button" class="btn btn-sm" ${(!canControl || !dev.online || pumpBlocked || pending) ? "disabled" : ""} data-cmd-dev="ESP-WTR-01" data-cmd-act="mode_auto" data-cmd-lbl="تحويل للوضع الآلي AUTO">آلي (AUTO)</button>
                  <button type="button" class="btn btn-sm" ${(!canControl || !dev.online || pumpBlocked || pending) ? "disabled" : ""} data-cmd-dev="ESP-WTR-01" data-cmd-act="mode_manual" data-cmd-lbl="تحويل للوضع اليدوي MANUAL">يدوي (MANUAL)</button>
                </div>
              </div>

              <div class="command-row">
                <div>
                  <strong>تشغيل / إيقاف المضخة</strong>
                  <div class="command-desc">
                    ${dev.leak_active ? "معطّل: وجود تسرب مياه نشط (<code>leak_active</code>)." : dev.pump_state === "SAFE_FAULT" ? "معطّل: عطل حساس (<code>SAFE_FAULT</code>)." : "يُرسل أمرًا مع <code>command_id</code> وينتظر التأكيد."}
                  </div>
                </div>
                <div class="flex-gap">
                  <button type="button" class="btn btn-sm btn-primary" ${(!canControl || !dev.online || pumpBlocked || pending) ? "disabled" : ""} data-cmd-dev="ESP-WTR-01" data-cmd-act="pump_on" data-cmd-lbl="تشغيل المضخة">تشغيل المضخة</button>
                  <button type="button" class="btn btn-sm btn-danger" ${(!canControl || !dev.online || pending) ? "disabled" : ""} data-cmd-dev="ESP-WTR-01" data-cmd-act="pump_off" data-cmd-lbl="إيقاف المضخة">إيقاف المضخة</button>
                </div>
              </div>
            </div>

            ${dev.leak_active && canControl ? `
              <div class="mt-12">
                <button type="button" class="btn btn-sm" data-cmd-dev="ESP-WTR-01" data-cmd-act="pump_on" data-cmd-lbl="اختبار 409 أثناء التسرب">اختبار إرسال أمر رغم التسرب (محاكاة 409)</button>
              </div>
            ` : ""}

            ${dev.last_command_result ? `
              <hr class="divider">
              <h3>آخر نتيجة أمر مسجّلة (<code>${dev.last_command_result.command_id}</code>)</h3>
              <p class="text-muted">
                الحالة: <code>${dev.last_command_result.status}</code> | السبب: <code>${dev.last_command_result.reason}</code> | الخرج: <code>${dev.last_command_result.output}</code><br>
                ${esc(dev.last_command_result.note)} (<code>${shortTime(dev.last_command_result.occurred_at)}</code>)
              </p>
            ` : ""}
          </div>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     SCREEN 10: SCHEDULES (/academic/schedules)
     ========================================================================== */
  function renderSchedules() {
    const override = renderOverrideState("عرض الجداول والقاعات");
    if (override) return override;

    return `
      <div class="page-header">
        <div>
          <h1>عرض الجداول والقاعات</h1>
          <div class="page-meta">${esc(state.data.meta.program)} | الدفعة: <code>${esc(state.data.meta.batch)}</code> | آخر مزامنة: <code>${esc(state.data.meta.frappeSyncAt)}</code></div>
        </div>
        <div class="page-actions">
          ${badge("info", "i", "المصدر: النظام الأكاديمي Frappe Education")}
          <button type="button" class="btn btn-sm" data-action="sim-transfer">محاكاة نقل قاعة من المصدر</button>
        </div>
      </div>

      ${renderFlash()}

      <div class="notice notice-info">
        <div class="notice-title">التعديل الخارجي للمواعيد والقاعات (ACD-RULE-10)</div>
        <div>يتم إنشاء الجلسات وتعديل المواعيد ونقل القاعات حصريًا داخل <strong>Frappe Education</strong> من قِبل مسؤول الجداول (<code>SCH</code>)، وتعرض المنصة النسخة المتزامنة للقراءة فقط.</div>
      </div>

      <div class="section-block">
        <div class="section-header"><h2>الجلسات المتزامنة (${state.data.sessions.length})</h2></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>session_id</th>
                <th>المادة</th>
                <th>المحاضر</th>
                <th>التاريخ والوقت</th>
                <th>القاعة والقارئ</th>
                <th>الحالة</th>
                <th>تحديث المصدر</th>
              </tr>
            </thead>
            <tbody>
              ${state.data.sessions.map((s) => `
                <tr>
                  <td><code>${esc(s.session_id)}</code></td>
                  <td><strong>${esc(s.course_name)}</strong><br><span class="text-muted">${esc(s.course_id)}</span></td>
                  <td>${esc(s.faculty_name)}</td>
                  <td><code>${s.date}</code><br><span class="text-muted">${shortTime(s.starts_at).slice(11)} – ${shortTime(s.ends_at).slice(11)}</span></td>
                  <td>
                    <code>${s.room_id}</code> — ${esc(s.room_label)}
                    <div class="text-muted">القارئ: <code>${s.reader_id}</code>${s.transferred_from ? ` | نُقلت من <code>${s.transferred_from}</code>` : ""}</div>
                  </td>
                  <td>${s.state === "active" ? badge("ok", "✓", "مجدولة") : badge("err", "×", "ملغاة")}</td>
                  <td><code>${shortTime(s.source_updated_at)}</code></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     SCREEN 11: ATTENDANCE MANAGEMENT (/academic/attendance)
     ========================================================================== */
  function renderAttendanceAdmin() {
    const override = renderOverrideState("إدارة ومتابعة الحضور");
    if (override) return override;

    const rows = state.data.attendanceAttempts.filter((a) => {
      if (state.filters.attStatus !== "ALL" && a.status !== state.filters.attStatus) return false;
      return true;
    });

    return `
      <div class="page-header">
        <div>
          <h1>إدارة ومتابعة الحضور والانصراف</h1>
          <div class="page-meta">عرض شامل لجميع محاولات القراءة (<code>attempt_id</code>) والقرارات المتخذة في الخادم (للقراءة فقط)</div>
        </div>
      </div>

      ${renderFlash()}

      <div class="section-block">
        <div class="section-header">
          <h2>سجل المحاولات (${rows.length})</h2>
          <div class="flex-gap">
            <label for="filter-att-status" class="text-muted">تصفية بالحالة:</label>
            <select id="filter-att-status" data-action="filter-att-status">
              <option value="ALL" ${state.filters.attStatus === "ALL" ? "selected" : ""}>الكل</option>
              <option value="accepted" ${state.filters.attStatus === "accepted" ? "selected" : ""}>accepted (مقبول)</option>
              <option value="rejected" ${state.filters.attStatus === "rejected" ? "selected" : ""}>rejected (مرفوض)</option>
              <option value="unverified" ${state.filters.attStatus === "unverified" ? "selected" : ""}>unverified (تعذّر التحقق)</option>
            </select>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>المحاولة</th>
                <th>الطالب</th>
                <th>الجلسة والقاعة</th>
                <th>العملية</th>
                <th>القرار والسبب</th>
                <th>الرسالة والتفاصيل الإدارية</th>
                <th>وقت الحدث</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map((a) => {
                const stBadge = a.status === "accepted" ? badge("ok", "✓", "accepted") : a.status === "unverified" ? badge("warn", "▲", "unverified") : badge("err", "×", "rejected");
                return `
                  <tr>
                    <td><code>${a.attempt_id}</code></td>
                    <td><strong>${esc(a.student_name)}</strong><br><code>${a.student_id}</code></td>
                    <td><code>${a.session_id}</code><br><span class="text-muted">${a.room_id} / ${a.reader_id}</span></td>
                    <td><code>${a.operation}</code></td>
                    <td>${stBadge}<br><code>${a.reason}</code></td>
                    <td>
                      ${esc(a.message_user)}
                      ${a.admin_detail ? `<div class="help-text">تفصيل إداري (ADM فقط): ${esc(a.admin_detail)}</div>` : ""}
                    </td>
                    <td><code>${shortTime(a.occurred_at)}</code></td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     SCREEN 12: ALERTS (/alerts)
     ========================================================================== */
  function renderAlerts() {
    const override = renderOverrideState("التنبيهات والإشعارات");
    if (override) return override;

    const u = state.currentUser;
    const list = getScopedAlerts().filter((a) => state.filters.alertType === "ALL" || a.type === state.filters.alertType);
    const canReview = u.role_code === "ADM" || u.role_code === "LAB";

    return `
      <div class="page-header">
        <div>
          <h1>التنبيهات والإشعارات</h1>
          <div class="page-meta">مصفّاة في الخادم حسب الدور والموقع — السجل التاريخي محفوظ ولا يُحذف (<code>LOG-RULE-04</code>)</div>
        </div>
        <div class="page-actions">
          <select data-action="filter-alert-type" aria-label="تصفية نوع التنبيه">
            <option value="ALL" ${state.filters.alertType === "ALL" ? "selected" : ""}>جميع الأنواع</option>
            <option value="smoke" ${state.filters.alertType === "smoke" ? "selected" : ""}>دخان المعمل (smoke)</option>
            <option value="leak" ${state.filters.alertType === "leak" ? "selected" : ""}>تسرب المياه (leak)</option>
            <option value="connection" ${state.filters.alertType === "connection" ? "selected" : ""}>انقطاع الاتصال (connection)</option>
            <option value="sensor_fault" ${state.filters.alertType === "sensor_fault" ? "selected" : ""}>عطل حساس (sensor_fault)</option>
          </select>
        </div>
      </div>

      ${renderFlash()}

      <div class="section-block">
        <div class="section-header"><h2>قائمة التنبيهات (${list.length})</h2></div>
        ${list.length === 0 ? `<div class="section-body"><p class="text-muted">لا توجد تنبيهات مطابقة لمعايير التصفية الحالية.</p></div>` : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>المعرّف</th>
                  <th>الشدة</th>
                  <th>المصدر والموقع</th>
                  <th>تفاصيل التنبيه</th>
                  <th>وقت الحدث والاستلام</th>
                  <th>المراجعة</th>
                  <th>إجراء</th>
                </tr>
              </thead>
              <tbody>
                ${list.map((a) => `
                  <tr>
                    <td><code>${a.alert_id}</code></td>
                    <td>${a.severity === "critical" ? badge("err", "!", "حرج") : badge("warn", "▲", "تحذير")}</td>
                    <td><code>${a.device_id}</code><br><span class="text-muted">${a.room_id}</span></td>
                    <td><strong>${esc(a.title)}</strong><div class="text-muted">${esc(a.message)}</div></td>
                    <td>
                      <div>الحدث: <code>${shortTime(a.occurred_at)}</code></div>
                      <div class="text-muted">الوصول: <code>${shortTime(a.received_at)}</code></div>
                    </td>
                    <td>
                      ${a.review_status === "reviewed"
                        ? `${badge("ok", "✓", "تمت المراجعة")}<div class="help-text">${esc(a.reviewed_by)} — ${shortTime(a.reviewed_at)}</div>`
                        : badge("warn", "▲", "نشط — بانتظار المراجعة")}
                    </td>
                    <td class="flex-gap">
                      <a class="btn btn-sm" href="${buildUrl(a.target_route)}" data-nav="${a.target_route}">فتح الوحدة</a>
                      ${canReview && a.review_status === "active" ? `<button type="button" class="btn btn-sm btn-primary" data-action="review-alert" data-aid="${a.alert_id}">تعليم كمُراجَع</button>` : ""}
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;
  }

  /* ==========================================================================
     SCREEN 13: REPORTS (/reports)
     ========================================================================== */
  function renderReports() {
    const override = renderOverrideState("التقارير");
    if (override) return override;

    const u = state.currentUser;
    const accepted = state.data.attendanceAttempts.filter((a) => a.status === "accepted" && a.operation === "check_in").length;
    const rejected = state.data.attendanceAttempts.filter((a) => a.status === "rejected").length;
    const unverified = state.data.attendanceAttempts.filter((a) => a.status === "unverified").length;

    return `
      <div class="page-header">
        <div>
          <h1>التقارير التشغيلية والأكاديمية</h1>
          <div class="page-meta">تُولد التقارير ضمن نطاق صلاحية الدور (<code>${u.role_code}</code>) فقط</div>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-sm" onclick="window.print()">طباعة التقرير</button>
        </div>
      </div>

      ${renderFlash()}

      <div class="section-block">
        <div class="section-header"><h2>ملخص البيانات المسجّلة</h2></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>مجال التقرير</th>
                <th>المؤشر</th>
                <th>القيمة الفعلية</th>
                <th>ملاحظة النطاق</th>
              </tr>
            </thead>
            <tbody>
              ${u.role_code === "ADM" ? `
                <tr><td>الحضور والانصراف</td><td>محاولات الحضور المقبولة / المرفوضة / تعذّر التحقق</td><td>${accepted} مقبول | ${rejected} مرفوض | ${unverified} غير متحقق</td><td>بيانات الجلسة التجريبية SES-001</td></tr>
              ` : ""}
              ${(u.role_code === "ADM" || u.role_code === "LAB") ? `
                <tr><td>سلامة المعمل (LAB-101)</td><td>إجمالي تنبيهات المعمل المحفوظة</td><td>${state.data.alerts.filter((a) => a.room_id === "LAB-101").length} تنبيه</td><td>السجل التاريخي محفوظ دون حذف</td></tr>
              ` : ""}
              ${(u.role_code === "ADM" || u.role_code === "MNT") ? `
                <tr><td>جاهزية الأجهزة</td><td>الوحدات المتصلة حاليًا</td><td>${Object.values(state.data.devices).filter((d) => d.online).length} من 3 وحدات</td><td>ESP-CLS-01 / ESP-LAB-01 / ESP-WTR-01</td></tr>
              ` : ""}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     SCREEN 14: AUDIT LOGS (/audit-logs)
     ========================================================================== */
  function renderAuditLogs() {
    const override = renderOverrideState("سجل العمليات والتدقيق");
    if (override) return override;

    return `
      <div class="page-header">
        <div>
          <h1>سجل العمليات والتدقيق (Audit Log)</h1>
          <div class="page-meta">للقراءة فقط — مقصور على مسؤول النظام المخوّل (بإذن)، ولا يُسمح بالتعديل أو الحذف</div>
        </div>
      </div>

      ${renderFlash()}

      <div class="section-block">
        <div class="section-header"><h2>الأحداث المسجّلة (${state.data.auditLogs.length})</h2></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>المعرّف</th>
                <th>المنفّذ</th>
                <th>نوع الإجراء</th>
                <th>المورد المستهدف</th>
                <th>النتيجة</th>
                <th>التفاصيل</th>
                <th>التوقيت (+03:00)</th>
              </tr>
            </thead>
            <tbody>
              ${state.data.auditLogs.map((log) => `
                <tr>
                  <td><code>${log.id}</code></td>
                  <td><code>${esc(log.actor)}</code></td>
                  <td><code>${esc(log.action)}</code></td>
                  <td><code>${esc(log.target)}</code></td>
                  <td>${log.result.includes("403") || log.result.includes("409") || log.result.includes("blocked") ? badge("err", "×", log.result) : badge("ok", "✓", log.result)}</td>
                  <td>${esc(log.detail)}</td>
                  <td><code>${shortTime(log.timestamp)}</code></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     SCREEN 15: SETTINGS (/settings)
     ========================================================================== */
  function renderSettings() {
    const override = renderOverrideState("إعدادات النظام");
    if (override) return override;

    return `
      <div class="page-header">
        <div>
          <h1>إعدادات النظام</h1>
          <div class="page-meta">الإعدادات التشغيلية وحالة التكامل (تُحفظ أسرار الربط خارج الشيفرة والواجهة)</div>
        </div>
      </div>

      ${renderFlash()}

      <div class="section-block">
        <div class="section-header"><h2>معلومات التكامل والبيئة</h2></div>
        <table class="kv-table">
          <tr><th>النظام الأكاديمي المرتبط</th><td><code>Frappe Education</code> (قراءة عبر HTTPX من الخادم فقط — لا توجد أسرار معروضة)</td></tr>
          <tr><th>حالة اتصال المصدر الأكاديمي</th><td>${state.data.meta.frappeAvailable ? badge("ok", "✓", "متاح") : badge("warn", "▲", "غير متاح (وضع عزل المرافق REL-NFR-08)")}</td></tr>
          <tr><th>المنطقة الزمنية المعتمدة</th><td><code>ISO 8601 ${esc(state.data.meta.timezone)}</code></td></tr>
          <tr><th>نافذة الحضور التجريبية</th><td>من 10 دقائق قبل البداية حتى 15 دقيقة بعدها؛ والانصراف قبل النهاية بـ 10 دقائق وبعدها بـ 10 دقائق.</td></tr>
          <tr><th>وسيط الاتصال للأجهزة</th><td><code>Eclipse Mosquitto (MQTT 3.1.1)</code> — QoS 1 للأحداث والأوامر والنتائج.</td></tr>
        </table>
      </div>
    `;
  }

  /* ==========================================================================
     STUDENT PWA (6 SCREENS: /stu/*)
     ========================================================================== */
  function renderStudentPwa() {
    const u = state.currentUser;
    const unread = state.data.notifications.STU.filter((n) => !n.is_read).length;
    const tabs = [
      { route: "/stu/home", label: "الرئيسية" },
      { route: "/stu/schedule", label: "الجدول" },
      { route: "/stu/attendance", label: "الحضور" },
      { route: "/stu/notifications", label: `الإشعارات${unread ? ` (${unread})` : ""}` },
      { route: "/stu/profile", label: "ملفي" }
    ];

    const override = renderOverrideState("تطبيق الطالب (PWA)");
    let body = override || "";

    if (!override) {
      if (state.route === "/stu/home") {
        const nextSess = state.data.sessions[1];
        const myAtt = state.data.attendanceAttempts.filter((a) => a.student_id === "STU-001");
        body = `
          <div class="page-header">
            <div>
              <h1>مرحبًا، ${esc(u.display_name)}</h1>
              <div class="page-meta"><code>${u.student_id}</code> | ${esc(state.data.meta.program)}</div>
            </div>
          </div>
          ${renderFlash()}
          <div class="section-block">
            <div class="section-header"><h2>المحاضرة القادمة في جدولك</h2><a class="btn btn-sm" href="${buildUrl('/stu/schedule')}" data-nav="/stu/schedule">الجدول كاملًا</a></div>
            <div class="section-body">
              <strong>${esc(nextSess.course_name)}</strong>
              <div class="text-muted mt-8">التاريخ: <code>${nextSess.date}</code> | القاعة الحالية: <code>${nextSess.room_id}</code> (${esc(nextSess.room_label)})</div>
              <div class="mt-12"><a class="btn btn-sm btn-primary" href="${buildUrl('/stu/sessions/' + nextSess.session_id)}" data-nav="/stu/sessions/${nextSess.session_id}">تفاصيل المحاضرة</a></div>
            </div>
          </div>
          <div class="section-block">
            <div class="section-header"><h2>آخر نتيجة حضور مسجّلة لك</h2><a class="btn btn-sm" href="${buildUrl('/stu/attendance')}" data-nav="/stu/attendance">السجل الكامل</a></div>
            <div class="section-body">
              ${myAtt.slice(0, 2).map((a) => `
                <div class="pwa-list-item" style="padding:8px 0;">
                  <div><strong>${esc(a.course_name)}</strong> (${a.operation === "check_in" ? "حضور" : "انصراف"})<div class="text-muted">${esc(a.message_user)}</div></div>
                  <div>${a.status === "accepted" ? badge("ok", "✓", "مقبول") : badge("err", "×", "مرفوض")}</div>
                </div>
              `).join("")}
            </div>
          </div>
        `;
      } else if (state.route === "/stu/schedule") {
        body = `
          <div class="page-header">
            <div>
              <h1>الجدول الدراسي الشخصي</h1>
              <div class="page-meta">المسار: <code>GET /api/v1/me/schedule</code> | آخر مزامنة: <code>${shortTime(state.data.meta.frappeSyncAt)}</code></div>
            </div>
          </div>
          ${renderFlash()}
          <div class="section-block">
            <ul class="pwa-list">
              ${state.data.sessions.map((s) => `
                <li class="pwa-list-item">
                  <div>
                    <strong>${esc(s.course_name)}</strong>
                    <div class="text-muted">${esc(s.faculty_name)} | <code>${s.date}</code> (${shortTime(s.starts_at).slice(11)}–${shortTime(s.ends_at).slice(11)})</div>
                    <div class="mt-8">القاعة الحالية: <code>${s.room_id}</code> ${s.transferred_from ? badge("warn", "▲", "منقولة من " + s.transferred_from) : ""} ${s.state === "cancelled" ? badge("err", "×", "ملغاة") : ""}</div>
                  </div>
                  <a class="btn btn-sm" href="${buildUrl('/stu/sessions/' + s.session_id)}" data-nav="/stu/sessions/${s.session_id}">التفاصيل</a>
                </li>
              `).join("")}
            </ul>
          </div>
        `;
      } else if (state.route.startsWith("/stu/sessions/")) {
        const sid = state.route.replace("/stu/sessions/", "");
        const s = state.data.sessions.find((x) => x.session_id === sid) || state.data.sessions[0];
        body = `
          <div class="page-header">
            <div>
              <h1>تفاصيل المحاضرة</h1>
              <div class="page-meta"><code>${esc(s.session_id)}</code></div>
            </div>
            <a class="btn btn-sm" href="${buildUrl('/stu/schedule')}" data-nav="/stu/schedule">العودة للجدول</a>
          </div>
          ${s.transferred_from ? `
            <div class="notice notice-warn">
              <div class="notice-title">▲ تنبيه نقل قاعة (session.changed)</div>
              <div>نُقلت المحاضرة من <code>${s.transferred_from}</code> إلى <code>${s.room_id}</code>. وقت تحديث الجدول: <code>${shortTime(s.source_updated_at)}</code>.</div>
            </div>
          ` : ""}
          <div class="section-block">
            <table class="kv-table">
              <tr><th>المقرر</th><td><strong>${esc(s.course_name)}</strong> (<code>${s.course_id}</code>)</td></tr>
              <tr><th>عضو هيئة التدريس</th><td>${esc(s.faculty_name)}</td></tr>
              <tr><th>القاعة الحالية</th><td><code>${s.room_id}</code> — ${esc(s.room_label)}</td></tr>
              <tr><th>التاريخ والوقت</th><td><code>${s.date}</code> | ${shortTime(s.starts_at).slice(11)} – ${shortTime(s.ends_at).slice(11)}</td></tr>
              <tr><th>وقت آخر مزامنة</th><td><code>${esc(s.source_updated_at)}</code></td></tr>
            </table>
          </div>
          <p class="text-muted">ملاحظة: يتم تحديد موقع الحضور تلقائيًا من قارئ القاعة المسجّل في الخادم، ولا يتاح تعديل القاعة من تطبيق الطالب.</p>
        `;
      } else if (state.route === "/stu/attendance") {
        const myAtt = state.data.attendanceAttempts.filter((a) => a.student_id === "STU-001");
        body = `
          <div class="page-header">
            <div>
              <h1>سجل الحضور والانصراف الشخصي</h1>
              <div class="page-meta">يعرض محاولاتك الشخصية فقط (لا يُعرض معرّف البطاقة <code>card_uid</code> أو بيانات طلبة آخرين)</div>
            </div>
          </div>
          ${renderFlash()}
          <div class="section-block">
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>المادة والجلسة</th>
                    <th>العملية</th>
                    <th>النتيجة</th>
                    <th>الرسالة</th>
                    <th>الوقت</th>
                  </tr>
                </thead>
                <tbody>
                  ${myAtt.map((a) => `
                    <tr>
                      <td><strong>${esc(a.course_name)}</strong><br><code>${a.session_id}</code></td>
                      <td>${a.operation === "check_in" ? "حضور" : "انصراف"}</td>
                      <td>${a.status === "accepted" ? badge("ok", "✓", "مقبول") : a.status === "unverified" ? badge("warn", "▲", "قيد المراجعة") : badge("err", "×", "مرفوض")}</td>
                      <td>${esc(a.message_user)}</td>
                      <td><code>${shortTime(a.occurred_at)}</code></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </div>
        `;
      } else if (state.route === "/stu/notifications") {
        const notes = state.data.notifications.STU;
        body = `
          <div class="page-header">
            <div><h1>الإشعارات</h1><div class="page-meta">إشعارات الحضور وتغييرات الجلسات الخاصة بك فقط</div></div>
          </div>
          <div class="section-block">
            <ul class="pwa-list">
              ${notes.map((n) => `
                <li class="pwa-list-item ${n.is_read ? "" : "unread"}">
                  <div>
                    <strong>${esc(n.title)}</strong> ${n.is_read ? "" : badge("info", "•", "جديد")}
                    <div class="text-muted">${esc(n.message)}</div>
                    <div class="help-text"><code>${shortTime(n.occurred_at)}</code></div>
                  </div>
                  <div class="flex-gap">
                    <a class="btn btn-sm" href="${buildUrl(n.route)}" data-nav="${n.route}">فتح</a>
                    ${!n.is_read ? `<button type="button" class="btn btn-sm" data-action="read-ntf" data-role="STU" data-nid="${n.id}">تعليم كمقروء</button>` : ""}
                  </div>
                </li>
              `).join("")}
            </ul>
          </div>
        `;
      } else if (state.route === "/stu/profile") {
        body = `
          <div class="page-header">
            <div><h1>الملف الشخصي</h1><div class="page-meta">بيانات القراءة فقط — لا يُسمح بتعديل الدور أو الصلاحيات</div></div>
          </div>
          ${renderFlash()}
          <div class="section-block">
            <table class="kv-table">
              <tr><th>الاسم</th><td>${esc(u.display_name)}</td></tr>
              <tr><th>اسم الدخول</th><td><code>${esc(u.username)}</code></td></tr>
              <tr><th>معرّف الطالب</th><td><code>${esc(u.student_id)}</code> / <code>${esc(u.external_ref_id)}</code></td></tr>
              <tr><th>الدور</th><td><code>STU</code> (الطالب — للقراءة فقط)</td></tr>
            </table>
          </div>
          <div class="section-block">
            <div class="section-header"><h2>اختبارات حماية الصلاحيات (المهمة 10)</h2></div>
            <div class="section-body flex-gap">
              <a class="btn btn-sm btn-danger" href="${buildUrl('/admin/users')}" data-action="test-direct-403">اختبار فتح رابط جلسة زميل/محاضر مباشرة (403)</a>
              <button type="button" class="btn btn-sm btn-danger" data-action="test-self-escalate">اختبار محاولة رفع الصلاحية إلى ADM (403)</button>
            </div>
          </div>
        `;
      }
    }

    return `
      <div class="pwa-container ${state.mobileFrame ? "mobile-frame" : ""}">
        <nav class="pwa-nav-tabs" aria-label="قائمة تطبيق الطالب">
          ${tabs.map((t) => `<a class="pwa-tab ${state.route === t.route || (t.route === "/stu/schedule" && state.route.startsWith("/stu/sessions/")) ? "active" : ""}" href="${buildUrl(t.route)}" data-nav="${t.route}">${t.label}</a>`).join("")}
        </nav>
        ${body}
      </div>
    `;
  }

  /* ==========================================================================
     LECTURER PWA (7 SCREENS: /lec/*)
     ========================================================================== */
  function renderLecturerPwa() {
    const u = state.currentUser;
    const mySessions = state.data.sessions.filter((s) => s.faculty_id === u.external_ref_id);
    const unread = state.data.notifications.LEC.filter((n) => !n.is_read).length;
    const tabs = [
      { route: "/lec/home", label: "الرئيسية" },
      { route: "/lec/sessions", label: "المحاضرات" },
      { route: "/lec/room-status", label: "حالة القاعة" },
      { route: "/lec/room-control", label: "التحكم" },
      { route: "/lec/notifications", label: `الإشعارات${unread ? ` (${unread})` : ""}` }
    ];

    const override = renderOverrideState("تطبيق المحاضر (PWA)");
    let body = override || "";

    if (!override) {
      if (state.route === "/lec/home") {
        const activeS = mySessions[0];
        body = `
          <div class="page-header">
            <div>
              <h1>مرحبًا، ${esc(u.display_name)}</h1>
              <div class="page-meta"><code>${esc(u.external_ref_id)}</code> | تطبيق عضو هيئة التدريس (PWA)</div>
            </div>
          </div>
          ${renderFlash()}
          <div class="section-block">
            <div class="section-header"><h2>الجلسات المسندة إليك (${mySessions.length})</h2></div>
            <ul class="pwa-list">
              ${mySessions.map((s) => `
                <li class="pwa-list-item">
                  <div>
                    <strong>${esc(s.course_name)}</strong> (<code>${s.session_id}</code>)
                    <div class="text-muted">القاعة: <code>${s.room_id}</code> | الحاضرون: <strong>${s.present_count}</strong> / ${s.enrolled_count}</div>
                  </div>
                  <div class="flex-gap">
                    <a class="btn btn-sm" href="${buildUrl('/lec/sessions/' + s.session_id)}" data-nav="/lec/sessions/${s.session_id}">التفاصيل</a>
                    <a class="btn btn-sm btn-primary" href="${buildUrl('/lec/sessions/' + s.session_id + '/attendance')}" data-nav="/lec/sessions/${s.session_id}/attendance">متابعة الحضور</a>
                  </div>
                </li>
              `).join("")}
            </ul>
          </div>
        `;
      } else if (state.route === "/lec/sessions") {
        body = `
          <div class="page-header">
            <div><h1>المحاضرات المجدولة</h1><div class="page-meta">يعرض الخادم جلساتك المسندة فقط (تُحجب جلسات المحاضرين الآخرين)</div></div>
          </div>
          <div class="section-block">
            <ul class="pwa-list">
              ${mySessions.map((s) => `
                <li class="pwa-list-item">
                  <div>
                    <strong>${esc(s.course_name)}</strong>
                    <div class="text-muted"><code>${s.date}</code> | القاعة: <code>${s.room_id}</code> ${s.transferred_from ? badge("warn", "▲", "منقولة من " + s.transferred_from) : ""}</div>
                  </div>
                  <div class="flex-gap">
                    <a class="btn btn-sm" href="${buildUrl('/lec/sessions/' + s.session_id)}" data-nav="/lec/sessions/${s.session_id}">تفاصيل</a>
                    <a class="btn btn-sm btn-primary" href="${buildUrl('/lec/sessions/' + s.session_id + '/attendance')}" data-nav="/lec/sessions/${s.session_id}/attendance">كشف الحضور</a>
                  </div>
                </li>
              `).join("")}
            </ul>
          </div>
        `;
      } else if (state.route.endsWith("/attendance") && state.route.startsWith("/lec/sessions/")) {
        const sid = state.route.replace("/lec/sessions/", "").replace("/attendance", "");
        const s = mySessions.find((x) => x.session_id === sid) || mySessions[0];
        const att = state.data.attendanceAttempts.filter((a) => a.session_id === "SES-001");
        body = `
          <div class="page-header">
            <div>
              <h1>متابعة حضور الطلبة — <code>${esc(s.session_id)}</code></h1>
              <div class="page-meta"><code>GET /api/v1/sessions/${esc(s.session_id)}/attendance</code> | تحديث مباشر عبر <code>attendance.updated</code></div>
            </div>
            <div class="page-actions">
              <button type="button" class="btn btn-sm btn-primary" data-action="sim-lec-checkin" data-sid="${s.session_id}">محاكاة حضور طالب جديد</button>
              <button type="button" class="btn btn-sm" data-action="sim-lec-dup" data-sid="${s.session_id}">محاكاة تمرير مكرر</button>
            </div>
          </div>
          ${renderFlash()}
          <div class="summary-strip">
            <div class="summary-item"><span class="summary-label">المسجلون في المادة</span><span class="summary-value">${s.enrolled_count}</span></div>
            <div class="summary-item"><span class="summary-label">عدد الحاضرين المؤكد</span><span class="summary-value">${s.present_count}</span><span class="summary-note">يزيد مرة واحدة لكل طالب مقبول</span></div>
            <div class="summary-item"><span class="summary-label">القاعة الحالية</span><span class="summary-value">${s.room_id}</span></div>
          </div>
          <div class="section-block">
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>الطالب</th><th>العملية</th><th>القرار</th><th>السبب</th><th>الوقت</th></tr></thead>
                <tbody>
                  ${att.map((a) => `
                    <tr>
                      <td><strong>${esc(a.student_name)}</strong> (<code>${a.student_id}</code>)</td>
                      <td><code>${a.operation}</code></td>
                      <td>${a.status === "accepted" ? badge("ok", "✓", "مقبول") : a.status === "unverified" ? badge("warn", "▲", "غير متحقق") : badge("err", "×", "مرفوض")}</td>
                      <td><code>${a.reason}</code></td>
                      <td><code>${shortTime(a.occurred_at)}</code></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </div>
        `;
      } else if (state.route.startsWith("/lec/sessions/")) {
        const sid = state.route.replace("/lec/sessions/", "");
        const s = mySessions.find((x) => x.session_id === sid) || mySessions[0];
        body = `
          <div class="page-header">
            <div><h1>تفاصيل المحاضرة</h1><div class="page-meta"><code>${esc(s.session_id)}</code></div></div>
            <a class="btn btn-sm" href="${buildUrl('/lec/sessions')}" data-nav="/lec/sessions">العودة للمحاضرات</a>
          </div>
          <div class="section-block">
            <table class="kv-table">
              <tr><th>المادة</th><td><strong>${esc(s.course_name)}</strong></td></tr>
              <tr><th>القاعة الحالية</th><td><code>${s.room_id}</code> — ${esc(s.room_label)}</td></tr>
              <tr><th>الوقت</th><td><code>${s.date}</code> | ${shortTime(s.starts_at).slice(11)}–${shortTime(s.ends_at).slice(11)}</td></tr>
              <tr><th>الحضور الحالي</th><td><strong>${s.present_count}</strong> من ${s.enrolled_count}</td></tr>
            </table>
          </div>
          <div class="flex-gap">
            <a class="btn btn-primary" href="${buildUrl('/lec/sessions/' + s.session_id + '/attendance')}" data-nav="/lec/sessions/${s.session_id}/attendance">فتح كشف الحضور</a>
            <a class="btn" href="${buildUrl('/lec/room-status')}" data-nav="/lec/room-status">حالة القاعة</a>
            <a class="btn" href="${buildUrl('/lec/room-control')}" data-nav="/lec/room-control">التحكم المسموح به</a>
          </div>
        `;
      } else if (state.route === "/lec/room-status") {
        const dev = state.data.devices["ESP-CLS-01"];
        body = `
          <div class="page-header">
            <div><h1>حالة القاعة المرتبطة بجلستك (<code>RM-101</code>)</h1><div class="page-meta">قراءة فقط — الاطلاع على القاعة منفصل عن صلاحية التحكم اليدوي</div></div>
          </div>
          <div class="section-block">
            <table class="kv-table">
              <tr><th>اتصال الوحدة</th><td>${dev.online ? badge("ok", "✓", "متصل") : badge("err", "×", "غير متصل")}</td></tr>
              <tr><th>الحرارة والرطوبة</th><td>${dev.temperature_c} °C | ${dev.humidity_pct} %</td></tr>
              <tr><th>الإضاءة والإنارة</th><td><code>light_raw: ${dev.light_raw}</code> | مخرج الإنارة: <code>${dev.light_output}</code> (${dev.control_mode})</td></tr>
              <tr><th>حالة النافذة</th><td><code>${dev.window_state}</code></td></tr>
              <tr><th>آخر تحديث</th><td><code>${shortTime(dev.occurred_at)}</code></td></tr>
            </table>
          </div>
        `;
      } else if (state.route === "/lec/room-control") {
        body = `
          <div class="page-header">
            <div><h1>التحكم المسموح به (<code>RM-101</code>)</h1><div class="page-meta">صلاحية مشروطة ومعلّقة — تظل معطّلة افتراضيًا لحين اعتماد التفويض من مسؤول النظام</div></div>
          </div>
          ${renderFlash()}
          ${renderClassroom(true)}
        `;
      } else if (state.route === "/lec/notifications") {
        const notes = state.data.notifications.LEC;
        body = `
          <div class="page-header"><div><h1>إشعارات المحاضر</h1><div class="page-meta">مستجدات الحضور وتغيير القاعات لجلساتك</div></div></div>
          <div class="section-block">
            <ul class="pwa-list">
              ${notes.map((n) => `
                <li class="pwa-list-item ${n.is_read ? "" : "unread"}">
                  <div>
                    <strong>${esc(n.title)}</strong> ${n.is_read ? "" : badge("info", "•", "جديد")}
                    <div class="text-muted">${esc(n.message)}</div>
                    <div class="help-text"><code>${shortTime(n.occurred_at)}</code></div>
                  </div>
                  <div class="flex-gap">
                    <a class="btn btn-sm" href="${buildUrl(n.route)}" data-nav="${n.route}">فتح</a>
                    ${!n.is_read ? `<button type="button" class="btn btn-sm" data-action="read-ntf" data-role="LEC" data-nid="${n.id}">تعليم كمقروء</button>` : ""}
                  </div>
                </li>
              `).join("")}
            </ul>
          </div>
        `;
      }
    }

    return `
      <div class="pwa-container ${state.mobileFrame ? "mobile-frame" : ""}">
        <nav class="pwa-nav-tabs" aria-label="قائمة تطبيق المحاضر">
          ${tabs.map((t) => `<a class="pwa-tab ${state.route === t.route || (t.route === "/lec/sessions" && state.route.startsWith("/lec/sessions/")) ? "active" : ""}" href="${buildUrl(t.route)}" data-nav="${t.route}">${t.label}</a>`).join("")}
        </nav>
        ${body}
      </div>
    `;
  }

  /* ==========================================================================
     MAIN RENDERER
     ========================================================================== */
  function renderMainView() {
    const u = state.currentUser;
    if (!u || state.route === "/login") return renderLogin();
    if (!canAccessRoute(u, state.route)) {
      addAudit(`${u.username} (${u.role_code})`, "access.direct_url", state.route, "403 Forbidden", "محاولة وصول مباشر لمسار غير مصرّح به");
      return `<div class="main-content" style="margin:0 auto;">${renderForbidden(state.route)}</div>`;
    }
    if (u.role_code === "STU") return renderStudentPwa();
    if (u.role_code === "LEC") return renderLecturerPwa();

    let content = "";
    switch (state.route) {
      case "/dashboard": content = renderDashboard(); break;
      case "/admin/users": content = renderUsers(); break;
      case "/admin/roles": content = renderRoles(); break;
      case "/admin/cards": content = renderCards(); break;
      case "/devices": content = renderDevices(); break;
      case "/units/classroom": content = renderClassroom(false); break;
      case "/units/lab": content = renderLab(); break;
      case "/units/water": content = renderWater(); break;
      case "/academic/schedules": content = renderSchedules(); break;
      case "/academic/attendance": content = renderAttendanceAdmin(); break;
      case "/alerts": content = renderAlerts(); break;
      case "/reports": content = renderReports(); break;
      case "/audit-logs": content = renderAuditLogs(); break;
      case "/settings": content = renderSettings(); break;
      default: content = renderDashboard();
    }

    return `
      <div class="app-shell">
        ${renderSidebar()}
        <main class="main-content">${content}</main>
      </div>
    `;
  }

  function render() {
    const root = document.getElementById("app");
    root.innerHTML = renderTopbar() + renderMainView();
    bindForms();
  }

  /* ==========================================================================
     EVENT DELEGATION & INTERACTIVE HANDLERS
     ========================================================================== */
  function bindForms() {
    const loginForm = document.getElementById("login-form");
    if (loginForm) {
      loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const username = document.getElementById("login-username").value.trim();
        loginAs(username);
      });
    }

    const addUserForm = document.getElementById("add-user-form");
    if (addUserForm) {
      addUserForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const username = document.getElementById("new-username").value.trim();
        const display = document.getElementById("new-display").value.trim();
        const role = document.getElementById("new-role").value;
        const ext = document.getElementById("new-ext").value.trim() || "—";
        if (state.data.users.some((x) => x.username === username)) {
          setFlash("err", "تعارض (409 Conflict)", `اسم الدخول (${username}) مستخدم مسبقًا.`);
          render(); return;
        }
        const newId = `USR-${String(state.data.users.length + 1).padStart(3, "0")}`;
        state.data.users.push({
          user_id: newId, username, display_name: display, role_code: role,
          external_ref_id: ext, is_active: true,
          can_control_devices: role === "ADM", can_view_audit: role === "ADM", created_at: nowISO()
        });
        addAudit(`${state.currentUser.username} (ADM)`, "user.create", newId, "201 Created", `إنشاء حساب ${username} بدور ${role}`);
        setFlash("ok", "تم إنشاء الحساب بنجاح", `تم توليد المعرّف ${newId} وتوثيق العملية في سجل التدقيق.`);
        render();
      });
    }

    const addCardForm = document.getElementById("add-card-form");
    if (addCardForm) {
      addCardForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const uid = document.getElementById("card-uid").value.trim().toUpperCase();
        const stuId = document.getElementById("card-stu").value.trim().toUpperCase();
        const stuName = document.getElementById("card-name").value.trim();
        if (state.data.cards.some((c) => c.card_uid === uid && c.status === "فعالة")) {
          addAudit(`${state.currentUser.username} (ADM)`, "card.assign", uid, "409 Conflict", "محاولة ربط بطاقة فعالة مستخدمة بالفعل");
          setFlash("err", "تعارض بطاقة (409 Conflict)", `البطاقة ${uid} مرتبطة وفعالة لحساب آخر بالفعل.`);
          render(); return;
        }
        state.data.cards.unshift({
          card_uid: uid, student_id: stuId, frappe_student: "EDU-STU-2026-00005",
          student_name: stuName, status: "فعالة", assigned_at: nowISO(), history: "ربط جديد عبر لوحة التحكم"
        });
        addAudit(`${state.currentUser.username} (ADM)`, "card.assign", `${uid} -> ${stuId}`, "201 Created", `ربط بطاقة جديدة بالطالب ${stuName}`);
        setFlash("ok", "تم ربط البطاقة", `تم تسجيل البطاقة ${uid} للطالب ${stuName} بنجاح.`);
        render();
      });
    }
  }

  document.addEventListener("click", (e) => {
    const navEl = e.target.closest("[data-nav]");
    if (navEl) {
      e.preventDefault();
      navigate(navEl.getAttribute("data-nav"));
      return;
    }

    const cmdBtn = e.target.closest("[data-cmd-dev]");
    if (cmdBtn && !cmdBtn.disabled) {
      sendUnitCommand(
        cmdBtn.getAttribute("data-cmd-dev"),
        cmdBtn.getAttribute("data-cmd-act"),
        cmdBtn.getAttribute("data-cmd-lbl")
      );
      return;
    }

    const actEl = e.target.closest("[data-action]");
    if (!actEl) return;
    if (actEl.tagName === "A") {
      e.preventDefault();
    }
    const action = actEl.getAttribute("data-action");

    if (action === "toggle-qa") { state.qaOpen = !state.qaOpen; render(); }
    else if (action === "toggle-menu") { state.mobileMenuOpen = !state.mobileMenuOpen; render(); }
    else if (action === "toggle-mobile-frame") { state.mobileFrame = !state.mobileFrame; syncBrowserUrl(state.route); render(); }
    else if (action === "dismiss-flash") { clearFlash(); render(); }
    else if (action === "quick-login") { loginAs(actEl.getAttribute("data-user")); }
    else if (action === "logout") { logout(); }
    else if (action === "set-override") { state.viewOverride = actEl.getAttribute("data-val"); render(); }
    else if (action === "sim-401") { logout("انتهت صلاحية جلسة الدخول أو تم تعطيل الحساب؛ يرجى إعادة المصادقة."); }
    else if (action === "refresh-rest") {
      state.data.meta.frappeSyncAt = nowISO();
      setFlash("ok", "تمت المزامنة عبر REST", `تم جلب أحدث حالة معتمدة في ${shortTime(state.data.meta.frappeSyncAt)}.`);
      render();
    }
    else if (action === "toggle-user-active") {
      const uid = actEl.getAttribute("data-uid");
      const target = state.data.users.find((x) => x.user_id === uid);
      if (!target) return;
      if (target.is_active && target.role_code === "ADM") {
        const activeAdmins = state.data.users.filter((x) => x.role_code === "ADM" && x.is_active).length;
        if (activeAdmins <= 1) {
          addAudit(`${state.currentUser.username} (ADM)`, "user.deactivate", uid, "409 Conflict", "رفض تعطيل آخر مسؤول نظام نشط (Last Admin Guard)");
          setFlash("err", "رفض العملية (409 Conflict)", "لا يمكن تعطيل آخر حساب مسؤول نظام (ADM) نشط في المنصة.");
          render(); return;
        }
      }
      target.is_active = !target.is_active;
      addAudit(`${state.currentUser.username} (ADM)`, target.is_active ? "user.activate" : "user.deactivate", uid, "200 OK", target.is_active ? "إعادة تفعيل الحساب" : "تعطيل الحساب وإلغاء الجلسة النشطة");
      setFlash("ok", target.is_active ? "تم تفعيل الحساب" : "تم تعطيل الحساب دون حذفه", `حالة الحساب ${uid} الآن: ${target.is_active ? "نشط" : "معطّل (is_active = false)"}.`);
      render();
    }
    else if (action === "toggle-lec-delegation") {
      state.data.delegations.lecManualControlEnabled = !state.data.delegations.lecManualControlEnabled;
      addAudit(`${state.currentUser.username} (ADM)`, "rbac.delegation", "LEC / RM-101", "200 OK", state.data.delegations.lecManualControlEnabled ? "تفعيل التفويض التجريبي للمحاضر" : "إعادة تعطيل تحكم المحاضر");
      setFlash("info", "تم تحديث حالة التفويض", state.data.delegations.lecManualControlEnabled ? "تم تفعيل التحكم المشروط للمحاضر في القاعة RM-101." : "تمت إعادة التحكم اليدوي للمحاضر إلى الحالة الافتراضية (معطّل).");
      render();
    }
    else if (action === "toggle-latching") {
      state.data.delegations.latchingLockEnabled = !state.data.delegations.latchingLockEnabled;
      render();
    }
    else if (action === "toggle-device-online") {
      const devId = actEl.getAttribute("data-dev");
      const dev = state.data.devices[devId];
      dev.online = !dev.online;
      if (!dev.online) {
        const aid = `ALT-${String(state.alertCounter++).padStart(3, "0")}`;
        state.data.alerts.unshift({
          alert_id: aid, device_id: devId, room_id: dev.room_id, type: "connection", severity: "warning",
          title: `انقطاع اتصال الوحدة (${devId})`, message: `تحولت الحالة إلى offline عبر Last Will؛ آخر حدث موثوق في ${shortTime(dev.occurred_at)}.`,
          active: true, review_status: "active", reviewed_by: null, reviewed_at: null,
          occurred_at: nowISO(), received_at: nowISO(), target_route: "/devices"
        });
      }
      setFlash(dev.online ? "ok" : "warn", dev.online ? `استعادة الاتصال (${devId})` : `انقطاع الاتصال (${devId})`, dev.online ? "عادت الوحدة للاتصال ونُشرت الحالة الفعلية." : "الوحدة غير متصلة (offline)؛ لن تُعرض البيانات القديمة كأنها آنية.");
      render();
    }
    else if (action === "toggle-dht") {
      const dev = state.data.devices[actEl.getAttribute("data-dev")];
      dev.dht_ok = !dev.dht_ok;
      render();
    }
    else if (action === "toggle-reed") {
      const dev = state.data.devices[actEl.getAttribute("data-dev")];
      dev.window_reed_ok = !dev.window_reed_ok;
      render();
    }
    else if (action === "sim-transfer") {
      const s = state.data.sessions.find((x) => x.session_id === "EDU-SSH-2026-00002");
      if (s) {
        const toRm102 = s.room_id === "RM-101";
        s.transferred_from = toRm102 ? "RM-101" : null;
        s.room_id = toRm102 ? "RM-102" : "RM-101";
        s.room_label = toRm102 ? "قاعة 2 (الدور الثالث — قاعة نقل دون قارئ)" : "قاعة 1 (الدور الثالث)";
        s.reader_id = toRm102 ? "—" : "RDR-CLS-01";
        s.source_updated_at = nowISO();
        if (toRm102) {
          state.data.notifications.STU.unshift({
            id: `NTF-${Date.now().toString().slice(-3)}`, severity: "warning", title: "نقل قاعة محاضرة (session.changed)",
            message: `نُقلت محاضرة مبادئ تعليم الآلة إلى القاعة RM-102. وقت تحديث الجدول: ${shortTime(s.source_updated_at)}.`,
            occurred_at: s.source_updated_at, route: `/stu/sessions/${s.session_id}`, is_read: false
          });
        }
        setFlash("warn", toRm102 ? "تحديث من Frappe (session.changed)" : "إعادة الجلسة إلى RM-101", toRm102 ? "نُقلت الجلسة EDU-SSH-2026-00002 إلى RM-102؛ بقي القارئ RDR-CLS-01 في RM-101." : "عادت الجلسة إلى القاعة الأصلية RM-101.");
      }
      render();
    }
    else if (action === "sim-leak") {
      const w = state.data.devices["ESP-WTR-01"];
      w.leak_active = !w.leak_active;
      w.occurred_at = nowISO();
      if (w.leak_active) {
        w.pump_state = "LOCKED_LEAK";
        w.output = "off";
        const aid = `ALT-${String(state.alertCounter++).padStart(3, "0")}`;
        state.data.alerts.unshift({
          alert_id: aid, device_id: "ESP-WTR-01", room_id: "SITE-WTR-01", type: "leak", severity: "critical",
          title: "تسرب مياه نشط في WTR-01 (LOCKED_LEAK)",
          message: "أوقفت الوحدة المضخة محليًا (output: off) ومنعت إعادة التشغيل وفق WTR-RULE-05.",
          active: true, review_status: "active", reviewed_by: null, reviewed_at: null,
          occurred_at: w.occurred_at, received_at: w.occurred_at, target_route: "/units/water"
        });
        setFlash("err", "تسرب مياه نشط (LOCKED_LEAK)", "أوقفت الوحدة المضخة محليًا ومُنع التشغيل حتى زوال التسرب.");
      } else {
        w.pump_state = "OFF";
        setFlash("ok", "زوال إشارة التسرب", "أصبحت حالة المضخة OFF مع استمرار الحاجة للتحقق قبل استئناف الضخ.");
      }
      render();
    }
    else if (action === "sim-wtr-fault") {
      const w = state.data.devices["ESP-WTR-01"];
      if (w.pump_state === "SAFE_FAULT") {
        w.level_sensor_ok = true; w.leak_sensor_ok = true; w.pump_state = "OFF";
        setFlash("ok", "استعادة سلامة الحساسات", "عاد قياس المستوى والتسرب للحالة السليمة.");
      } else {
        w.level_sensor_ok = false; w.pump_state = "SAFE_FAULT"; w.output = "off";
        setFlash("warn", "وضع أمان وقائي (SAFE_FAULT)", "تعطل حساس المستوى — توقفت الأتمتة ومُنع التشغيل اليدوي حتى الفحص.");
      }
      render();
    }
    else if (action === "sim-smoke") {
      const l = state.data.devices["ESP-LAB-01"];
      l.safety_level = l.safety_level === "critical" ? "normal" : "critical";
      l.smoke_raw = l.safety_level === "critical" ? 2450 : 420;
      l.buzzer_active = l.safety_level === "critical";
      l.occurred_at = nowISO();
      if (l.safety_level === "critical") {
        const aid = `ALT-${String(state.alertCounter++).padStart(3, "0")}`;
        state.data.alerts.unshift({
          alert_id: aid, device_id: "ESP-LAB-01", room_id: "LAB-101", type: "smoke", severity: "critical",
          title: "خطر دخان نشط في المعمل LAB-101",
          message: "تجاوز مؤشر MQ-2 العتبة الحرجة (2450) وتم تفعيل Buzzer محليًا (إنذار تجريبي أولي).",
          active: true, review_status: "active", reviewed_by: null, reviewed_at: null,
          occurred_at: l.occurred_at, received_at: l.occurred_at, target_route: "/units/lab"
        });
        setFlash("err", "تنبيه سلامة حرج (LAB-101)", "وصل تنبيه دخان حرج عبر alert.created وتم تفعيل المنبه الصوتي محليًا.");
      } else {
        setFlash("ok", "عودة المعمل للحالة الطبيعية", "عادت قراءة الدخان للوضع الطبيعي مع الاحتفاظ بسجل التنبيه السابق.");
      }
      render();
    }
    else if (action === "sim-offline-wtr") {
      const w = state.data.devices["ESP-WTR-01"];
      w.online = !w.online;
      setFlash(w.online ? "ok" : "warn", w.online ? "عودة اتصال WTR-01" : "انقطاع اتصال WTR-01", w.online ? "تمت استعادة اتصال وحدة المياه." : "تم فصل اتصال وحدة المياه لمحاكاة فقد الاتصال وحالة عدم تأكيد الأمر.");
      render();
    }
    else if (action === "review-alert") {
      const aid = actEl.getAttribute("data-aid");
      const al = state.data.alerts.find((x) => x.alert_id === aid);
      if (al) {
        al.review_status = "reviewed";
        al.reviewed_by = state.currentUser.username;
        al.reviewed_at = nowISO();
        addAudit(`${state.currentUser.username} (${state.currentUser.role_code})`, "alert.review", aid, "200 OK", "تعليم التنبيه كمُراجَع مع حفظ السجل التاريخي");
        setFlash("ok", `تمت مراجعة التنبيه (${aid})`, "تم تحديث حالة المراجعة مع الاحتفاظ بالتنبيه في السجل التاريخي.");
      }
      render();
    }
    else if (action === "read-ntf") {
      const role = actEl.getAttribute("data-role");
      const nid = actEl.getAttribute("data-nid");
      const n = state.data.notifications[role].find((x) => x.id === nid);
      if (n) n.is_read = true;
      render();
    }
    else if (action === "test-direct-403") {
      navigate("/admin/users");
    }
    else if (action === "test-self-escalate") {
      addAudit(`${state.currentUser.username} (${state.currentUser.role_code})`, "user.self_escalate", state.currentUser.user_id, "403 Forbidden", "محاولة غير مصرّح بها لتعديل الدور ذاتيًا إلى ADM");
      setFlash("err", "تم رفض تعديل الدور (403 Forbidden)", "لا يسمح الخادم برفع الصلاحيات ذاتيًا (Mass Assignment Protection)، وسُجّلت المحاولة في سجل التدقيق.");
      render();
    }
    else if (action === "sim-lec-checkin") {
      const sid = actEl.getAttribute("data-sid");
      const s = state.data.sessions.find((x) => x.session_id === sid);
      if (s && s.present_count < s.enrolled_count) {
        s.present_count += 1;
        state.data.attendanceAttempts.unshift({
          attempt_id: `ATT-${String(state.attemptCounter++).padStart(3, "0")}`,
          session_id: "SES-001", course_name: s.course_name, student_id: "STU-002", student_name: "ريم عبدالله السالم",
          reader_id: "RDR-CLS-01", room_id: s.room_id, operation: "check_in", status: "accepted", reason: "eligible",
          message_user: "تم تسجيل حضورك بنجاح.", occurred_at: nowISO(), received_at: nowISO()
        });
        setFlash("ok", "تحديث مباشر (attendance.updated)", "تم قبول حضور STU-002 وزاد عدد الحاضرين مرة واحدة.");
      }
      render();
    }
    else if (action === "sim-lec-dup") {
      state.data.attendanceAttempts.unshift({
        attempt_id: `ATT-${String(state.attemptCounter++).padStart(3, "0")}`,
        session_id: "SES-001", course_name: "مبادئ تعليم الآلة", student_id: "STU-001", student_name: "أحمد علي المعمري",
        reader_id: "RDR-CLS-01", room_id: "RM-101", operation: "check_in", status: "rejected", reason: "already_present",
        message_user: "سبق تسجيل حضورك الساعة 09:00.", occurred_at: nowISO(), received_at: nowISO()
      });
      setFlash("warn", "تكرار تمرير البطاقة (ATT-RULE-07)", "سُجّلت محاولة مرفوضة (already_present) دون زيادة عدد الحاضرين.");
      render();
    }
  });

  document.addEventListener("change", (e) => {
    const el = e.target;
    const action = el.getAttribute("data-action");
    if (!action) return;

    if (action === "toggle-adm-perm") {
      const uid = el.getAttribute("data-uid");
      const perm = el.getAttribute("data-perm");
      const target = state.data.users.find((x) => x.user_id === uid);
      if (target) {
        target[perm] = el.checked;
        addAudit(`${state.currentUser.username} (ADM)`, "rbac.sub_perm", `${uid} / ${perm}`, "200 OK", `تحديث الإذن الفرعي إلى ${el.checked}`);
        render();
      }
    } else if (action === "change-card-status") {
      const uid = el.getAttribute("data-uid");
      const card = state.data.cards.find((c) => c.card_uid === uid);
      if (card) {
        card.status = el.value;
        card.history = `${card.history} | تغيير الحالة إلى «${el.value}» في ${shortTime(nowISO())}`;
        addAudit(`${state.currentUser.username} (ADM)`, "card.status", uid, "200 OK", `تغيير حالة البطاقة إلى ${el.value}`);
        setFlash("ok", "تم تحديث حالة البطاقة", `حالة البطاقة ${uid} الآن: ${el.value}.`);
        render();
      }
    } else if (action === "filter-att-status") {
      state.filters.attStatus = el.value; render();
    } else if (action === "filter-alert-type") {
      state.filters.alertType = el.value; render();
    } else if (action === "set-lab-safety") {
      const dev = state.data.devices["ESP-LAB-01"];
      dev.safety_level = el.value;
      dev.occurred_at = nowISO();
      if (el.value === "normal") { dev.smoke_raw = 420; dev.buzzer_active = false; }
      else if (el.value === "warning") { dev.smoke_raw = 1320; dev.buzzer_active = false; }
      else if (el.value === "critical") { dev.smoke_raw = 2450; dev.buzzer_active = true; }
      else if (el.value === "sensor_fault") { dev.smoke_raw = 4095; dev.buzzer_active = false; }
      render();
    }
  });

  function applyLocationFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const autoRoleUser = params.get("role");
    const pageParam = params.get("page");
    const mobileParam = params.get("mobile");
    const stateParam = params.get("state");
    const simParam = params.get("sim");
    const legacyHash = window.location.hash.replace(/^#/, "");
    const requestedRoute = pageParam || legacyHash || "";

    state.mobileFrame = mobileParam === "1";

    if (["normal", "loading", "empty", "error"].includes(stateParam)) {
      state.viewOverride = stateParam;
    } else {
      state.viewOverride = "normal";
    }

    if (autoRoleUser) {
      const found = state.data.users.find((u) => u.username === autoRoleUser || u.role_code === autoRoleUser.toUpperCase());
      if (found && found.is_active) {
        state.currentUser = found;
        state.route = requestedRoute || getDefaultRoute(found.role_code);
      } else {
        state.currentUser = null;
        state.route = "/login";
      }
    } else if (requestedRoute === "/login" || !requestedRoute) {
      state.currentUser = null;
      state.route = "/login";
    } else if (state.currentUser) {
      state.route = requestedRoute;
    } else {
      state.route = "/login";
    }

    // Optional scenario simulation via URL (?sim=leak|smoke|transfer|offline) for Figma imports
    if (simParam === "leak") {
      const w = state.data.devices["ESP-WTR-01"];
      w.leak_active = true; w.pump_state = "LOCKED_LEAK"; w.output = "off";
    } else if (simParam === "smoke") {
      const l = state.data.devices["ESP-LAB-01"];
      l.safety_level = "critical"; l.smoke_raw = 2450; l.buzzer_active = true;
    } else if (simParam === "transfer") {
      const s = state.data.sessions.find((x) => x.session_id === "EDU-SSH-2026-00002");
      if (s && s.room_id === "RM-101") {
        s.transferred_from = "RM-101"; s.room_id = "RM-102";
        s.room_label = "قاعة 2 (الدور الثالث — قاعة نقل دون قارئ)"; s.reader_id = "—";
      }
    } else if (simParam === "offline") {
      state.data.devices["ESP-WTR-01"].online = false;
    }
  }

  window.addEventListener("popstate", () => {
    applyLocationFromUrl();
    render();
  });

  window.addEventListener("hashchange", () => {
    const h = window.location.hash.replace(/^#/, "");
    if (h && h !== state.route) {
      state.route = h;
      render();
    }
  });

  // Boot — supports clean query URLs for Figma html.to.design auto-linking:
  // e.g. ?role=admin01&page=/units/water  |  ?role=student01&page=/stu/schedule
  applyLocationFromUrl();
  render();
})();
