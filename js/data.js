/* ==========================================================================
   Smart Campus Platform — Reference Data Model
   Aligned strictly with Common Reference v1.0 (19 Dec 2026) and team S1 docs.
   ========================================================================== */

window.SMART_CAMPUS_DATA = {
  meta: {
    university: "الجامعة التخصصية الحديثة",
    program: "تقنية المعلومات — المستوى الرابع",
    term: "2026–2027 | الفصل الثاني (17 أكتوبر 2026 – 28 فبراير 2027)",
    batch: "IT-L4-S2-2026-2027",
    frappeSyncAt: "2026-12-27T08:55:00+03:00",
    frappeAvailable: true,
    wsConnected: true,
    timezone: "+03:00 (توقيت عدن)"
  },

  roles: {
    ADM: { code: "ADM", name: "مسؤول النظام", username: "admin01", ui: "web", scope: "الحسابات والبطاقات والمراقبة" },
    SCH: { code: "SCH", name: "مسؤول الجداول والقاعات", username: "schedule01", ui: "web", scope: "التعديل في المصدر الأكاديمي (Frappe) والعرض المتزامن" },
    LEC: { code: "LEC", name: "عضو هيئة التدريس", username: "lecturer01", ui: "pwa_lec", scope: "الجلسات المسندة إليه وكشوف طلبته" },
    STU: { code: "STU", name: "الطالب", username: "student01", ui: "pwa_stu", scope: "جدوله الشخصي وسجل حضوره وإشعاراته" },
    LAB: { code: "LAB", name: "مسؤول المختبر والسلامة", username: "safety01", ui: "web", scope: "مؤشرات المعمل LAB-101 وسجل التنبيهات" },
    MNT: { code: "MNT", name: "مسؤول التقنية والصيانة", username: "maintenance01", ui: "web", scope: "الاتصال والموقع والأعطال للوحدات الثلاث" }
  },

  users: [
    { user_id: "USR-001", username: "admin01", display_name: "أ. سالم الحاج", role_code: "ADM", external_ref_id: "—", is_active: true, can_control_devices: true, can_view_audit: true, created_at: "2026-12-20T09:00:00+03:00" },
    { user_id: "USR-002", username: "schedule01", display_name: "أ. منير الشامي", role_code: "SCH", external_ref_id: "—", is_active: true, can_control_devices: false, can_view_audit: false, created_at: "2026-12-20T09:05:00+03:00" },
    { user_id: "USR-003", username: "lecturer01", display_name: "أ. هدى بركات", role_code: "LEC", external_ref_id: "EDU-FCT-2026-00002", is_active: true, can_control_devices: false, can_view_audit: false, created_at: "2026-12-20T09:10:00+03:00" },
    { user_id: "USR-004", username: "student01", display_name: "أحمد علي المعمري", role_code: "STU", external_ref_id: "EDU-STU-2026-00001", student_id: "STU-001", is_active: true, can_control_devices: false, can_view_audit: false, created_at: "2026-12-20T09:15:00+03:00" },
    { user_id: "USR-005", username: "safety01", display_name: "م. طارق الأهدل", role_code: "LAB", external_ref_id: "—", is_active: true, can_control_devices: false, can_view_audit: false, created_at: "2026-12-20T09:20:00+03:00" },
    { user_id: "USR-006", username: "maintenance01", display_name: "م. خالد الذماري", role_code: "MNT", external_ref_id: "—", is_active: true, can_control_devices: false, can_view_audit: false, created_at: "2026-12-20T09:25:00+03:00" },
    { user_id: "USR-007", username: "student10", display_name: "ياسر محمد نعمان", role_code: "STU", external_ref_id: "EDU-STU-2026-00010", student_id: "STU-010", is_active: true, can_control_devices: false, can_view_audit: false, created_at: "2026-12-20T09:30:00+03:00" }
  ],

  rbacMatrix: [
    { fn: "إدارة الحسابات والأدوار", ADM: "إدارة", SCH: "—", LEC: "—", STU: "—", LAB: "—", MNT: "—" },
    { fn: "إدارة البطاقات (RFID)", ADM: "إدارة", SCH: "—", LEC: "—", STU: "—", LAB: "—", MNT: "—" },
    { fn: "المواعيد والقاعات", ADM: "عرض", SCH: "تعديل خارجي", LEC: "جلساته", STU: "جدوله", LAB: "—", MNT: "—" },
    { fn: "سجلات الحضور والانصراف", ADM: "عرض", SCH: "—", LEC: "جلساته", STU: "سجله", LAB: "—", MNT: "—" },
    { fn: "بيانات الأجهزة والوحدات", ADM: "عرض", SCH: "—", LEC: "حالة قاعته", STU: "—", LAB: "مؤشرات", MNT: "تشخيص" },
    { fn: "التحكم اليدوي بالأجهزة", ADM: "بإذن", SCH: "—", LEC: "مشروط*", STU: "—", LAB: "—", MNT: "—" },
    { fn: "تنبيهات المعمل الذكي", ADM: "عرض", SCH: "—", LEC: "—", STU: "—", LAB: "متابعة", MNT: "—" },
    { fn: "سجل التدقيق والعمليات", ADM: "بإذن", SCH: "—", LEC: "—", STU: "—", LAB: "—", MNT: "—" }
  ],

  delegations: {
    lecManualControlEnabled: false,
    lecDelegatedRoom: "RM-101",
    lecDelegatedSession: "EDU-SSH-2026-00002",
    latchingLockEnabled: false
  },

  cards: [
    { card_uid: "04A1002B", student_id: "STU-001", frappe_student: "EDU-STU-2026-00001", student_name: "أحمد علي المعمري", status: "فعالة", assigned_at: "2026-12-20T10:00:00+03:00", history: "ربط أولي" },
    { card_uid: "04A1002C", student_id: "STU-002", frappe_student: "EDU-STU-2026-00002", student_name: "ريم عبدالله السالم", status: "فعالة", assigned_at: "2026-12-20T10:05:00+03:00", history: "ربط أولي" },
    { card_uid: "04A1002D", student_id: "STU-003", frappe_student: "EDU-STU-2026-00003", student_name: "عمر سعيد البعداني", status: "موقوفة", assigned_at: "2026-12-20T10:10:00+03:00", history: "إيقاف إداري مؤقت في 2026-12-25" },
    { card_uid: "04A1002E", student_id: "STU-004", frappe_student: "EDU-STU-2026-00004", student_name: "سارة ناصر الحمادي", status: "مستبدلة", assigned_at: "2026-12-20T10:15:00+03:00", history: "استُبدلت بالبطاقة 04A1009F بسبب الفقد" },
    { card_uid: "04A1009F", student_id: "STU-004", frappe_student: "EDU-STU-2026-00004", student_name: "سارة ناصر الحمادي", status: "فعالة", assigned_at: "2026-12-24T11:20:00+03:00", history: "بديلة للبطاقة المفقودة 04A1002E" },
    { card_uid: "04A1003A", student_id: "STU-010", frappe_student: "EDU-STU-2026-00010", student_name: "ياسر محمد نعمان", status: "فعالة", assigned_at: "2026-12-20T10:30:00+03:00", history: "ربط أولي (مستبعد من قائمة SES-001 للاختبار)" }
  ],

  sessions: [
    {
      session_id: "EDU-SSH-2026-00001",
      course_id: "CRS-GP2",
      course_name: "مشروع التخرج 2",
      section_id: "IT-L4-S2-2026-2027",
      faculty_id: "EDU-FCT-2026-00001",
      faculty_name: "د. يحيى علي السماوي",
      room_id: "RM-101",
      room_label: "قاعة 1 (الدور الثالث)",
      frappe_room: "HTL-ROOM-2026-00001",
      reader_id: "RDR-CLS-01",
      date: "2026-12-27",
      starts_at: "2026-12-27T10:00:00+03:00",
      ends_at: "2026-12-27T12:00:00+03:00",
      source_updated_at: "2026-12-26T14:00:00+03:00",
      state: "active",
      enrolled_count: 9,
      present_count: 7,
      transferred_from: null
    },
    {
      session_id: "EDU-SSH-2026-00002",
      course_id: "CRS-ML1",
      course_name: "مبادئ تعليم الآلة",
      section_id: "IT-L4-S2-2026-2027",
      faculty_id: "EDU-FCT-2026-00002",
      faculty_name: "أ. هدى بركات",
      room_id: "RM-101",
      room_label: "قاعة 1 (الدور الثالث)",
      frappe_room: "HTL-ROOM-2026-00001",
      reader_id: "RDR-CLS-01",
      date: "2026-12-29",
      starts_at: "2026-12-29T08:00:00+03:00",
      ends_at: "2026-12-29T10:00:00+03:00",
      source_updated_at: "2026-12-27T08:30:00+03:00",
      state: "active",
      enrolled_count: 9,
      present_count: 6,
      transferred_from: null
    },
    {
      session_id: "EDU-SSH-2026-00003",
      course_id: "CRS-WMC",
      course_name: "الشبكات اللاسلكية وحوسبة الموبايل",
      section_id: "IT-L4-S2-2026-2027",
      faculty_id: "EDU-FCT-2026-00004",
      faculty_name: "أ. نبيل حيدر",
      room_id: "RM-102",
      room_label: "قاعة 2 (الدور الثالث — قاعة نقل دون قارئ)",
      frappe_room: "HTL-ROOM-2026-00002",
      reader_id: "—",
      date: "2026-12-29",
      starts_at: "2026-12-29T10:00:00+03:00",
      ends_at: "2026-12-29T13:00:00+03:00",
      source_updated_at: "2026-12-26T16:15:00+03:00",
      state: "active",
      enrolled_count: 10,
      present_count: 0,
      transferred_from: null
    },
    {
      session_id: "EDU-SSH-2026-00004",
      course_id: "CRS-ML1",
      course_name: "مبادئ تعليم الآلة (عملي)",
      section_id: "IT-L4-S2-2026-2027",
      faculty_id: "EDU-FCT-2026-00003",
      faculty_name: "أ. فاتن عبدالرحمن",
      room_id: "LAB-101",
      room_label: "معمل 1 (الدور الثاني)",
      frappe_room: "HTL-ROOM-2026-00003",
      reader_id: "RDR-LAB-01",
      date: "2026-12-31",
      starts_at: "2026-12-31T08:00:00+03:00",
      ends_at: "2026-12-31T10:00:00+03:00",
      source_updated_at: "2026-12-26T16:20:00+03:00",
      state: "active",
      enrolled_count: 9,
      present_count: 0,
      transferred_from: null
    },
    {
      session_id: "SES-001",
      course_id: "CRS-01",
      course_name: "جلسة اختبار محاكاة الحضور (مبادئ تعليم الآلة)",
      section_id: "SEC-01",
      faculty_id: "EDU-FCT-2026-00002",
      faculty_name: "أ. هدى بركات",
      room_id: "RM-101",
      room_label: "قاعة 1 (الدور الثالث)",
      frappe_room: "HTL-ROOM-2026-00001",
      reader_id: "RDR-CLS-01",
      date: "2026-12-26",
      starts_at: "2026-12-26T09:00:00+03:00",
      ends_at: "2026-12-26T11:00:00+03:00",
      source_updated_at: "2026-12-26T08:45:00+03:00",
      state: "active",
      enrolled_count: 9,
      present_count: 1,
      transferred_from: null
    }
  ],

  /* Full 12 simulated attendance cases from Asaad's S1 deliverable */
  attendanceAttempts: [
    { attempt_id: "ATT-001", session_id: "SES-001", course_name: "مبادئ تعليم الآلة", student_id: "STU-001", student_name: "أحمد علي المعمري", reader_id: "RDR-CLS-01", room_id: "RM-101", operation: "check_in", status: "accepted", reason: "eligible", message_user: "تم تسجيل حضورك بنجاح.", occurred_at: "2026-12-26T09:00:00+03:00", received_at: "2026-12-26T09:00:01+03:00" },
    { attempt_id: "ATT-002", session_id: "SES-001", course_name: "مبادئ تعليم الآلة", student_id: "STU-001", student_name: "أحمد علي المعمري", reader_id: "RDR-CLS-01", room_id: "RM-101", operation: "check_in", status: "rejected", reason: "already_present", message_user: "سبق تسجيل حضورك الساعة 09:00.", occurred_at: "2026-12-26T09:02:00+03:00", received_at: "2026-12-26T09:02:01+03:00" },
    { attempt_id: "ATT-003", session_id: "SES-001", course_name: "مبادئ تعليم الآلة", student_id: "STU-010", student_name: "ياسر محمد نعمان", reader_id: "RDR-CLS-01", room_id: "RM-101", operation: "check_in", status: "rejected", reason: "not_enrolled", message_user: "أنت غير مسجل في هذه المادة.", occurred_at: "2026-12-26T09:04:00+03:00", received_at: "2026-12-26T09:04:01+03:00" },
    { attempt_id: "ATT-004", session_id: "SES-001", course_name: "مبادئ تعليم الآلة", student_id: "STU-002", student_name: "ريم عبدالله السالم", reader_id: "RDR-CLS-01", room_id: "RM-101", operation: "check_in", status: "rejected", reason: "no_session", message_user: "انتقلت المحاضرة إلى قاعة 2 (RM-102).", occurred_at: "2026-12-26T09:06:00+03:00", received_at: "2026-12-26T09:06:01+03:00" },
    { attempt_id: "ATT-005", session_id: "SES-001", course_name: "مبادئ تعليم الآلة", student_id: "STU-002", student_name: "ريم عبدالله السالم", reader_id: "RDR-CLS-01", room_id: "RM-101", operation: "check_in", status: "rejected", reason: "no_session", message_user: "أُلغيت المحاضرة بحسب الجدول المحدّث.", occurred_at: "2026-12-26T09:08:00+03:00", received_at: "2026-12-26T09:08:01+03:00" },
    { attempt_id: "ATT-006", session_id: "SES-001", course_name: "مبادئ تعليم الآلة", student_id: "STU-003", student_name: "عمر سعيد البعداني", reader_id: "RDR-CLS-01", room_id: "RM-101", operation: "check_in", status: "rejected", reason: "inactive_card", message_user: "البطاقة غير فعالة. راجع مسؤول النظام.", admin_detail: "حالة البطاقة 04A1002D موقوفة إداريًا", occurred_at: "2026-12-26T09:10:00+03:00", received_at: "2026-12-26T09:10:01+03:00" },
    { attempt_id: "ATT-007", session_id: "SES-001", course_name: "مبادئ تعليم الآلة", student_id: "STU-004", student_name: "سارة ناصر الحمادي", reader_id: "RDR-CLS-01", room_id: "RM-101", operation: "check_in", status: "unverified", reason: "source_unavailable", message_user: "تعذّر التحقق الآن. حُفظت المحاولة للمراجعة.", admin_detail: "تعذّر جلب قائمة المسجلين من Frappe (انتهاء مهلة HTTPX 5s)", occurred_at: "2026-12-26T09:12:00+03:00", received_at: "2026-12-26T09:12:05+03:00" },
    { attempt_id: "ATT-008", session_id: "SES-001", course_name: "مبادئ تعليم الآلة", student_id: "STU-005", student_name: "محمد يحيى القباطي", reader_id: "RDR-CLS-01", room_id: "RM-101", operation: "check_in", status: "rejected", reason: "outside_window", message_user: "انتهت فترة تسجيل الحضور.", occurred_at: "2026-12-26T09:16:00+03:00", received_at: "2026-12-26T09:16:01+03:00" },
    { attempt_id: "ATT-009", session_id: "SES-001", course_name: "مبادئ تعليم الآلة", student_id: "STU-006", student_name: "نورة فؤاد الشرعبي", reader_id: "RDR-CLS-01", room_id: "RM-101", operation: "check_out", status: "rejected", reason: "no_check_in", message_user: "لا يوجد حضور سابق لهذه المحاضرة.", occurred_at: "2026-12-26T10:55:00+03:00", received_at: "2026-12-26T10:55:01+03:00" },
    { attempt_id: "ATT-010", session_id: "SES-001", course_name: "مبادئ تعليم الآلة", student_id: "STU-001", student_name: "أحمد علي المعمري", reader_id: "RDR-CLS-01", room_id: "RM-101", operation: "check_out", status: "accepted", reason: "eligible", message_user: "تم تسجيل انصرافك مع بقاء سجل الحضور.", occurred_at: "2026-12-26T11:00:00+03:00", received_at: "2026-12-26T11:00:01+03:00" },
    { attempt_id: "ATT-011", session_id: "SES-001", course_name: "مبادئ تعليم الآلة", student_id: "STU-001", student_name: "أحمد علي المعمري", reader_id: "RDR-CLS-01", room_id: "RM-101", operation: "check_out", status: "rejected", reason: "already_out", message_user: "سبق تسجيل انصرافك الساعة 11:00.", occurred_at: "2026-12-26T11:02:00+03:00", received_at: "2026-12-26T11:02:01+03:00" }
  ],

  devices: {
    "ESP-CLS-01": {
      unit_id: "CLS-01",
      device_id: "ESP-CLS-01",
      name: "وحدة القاعة الذكية",
      room_id: "RM-101",
      room_label: "قاعة 1 (الدور الثالث)",
      reader_id: "RDR-CLS-01",
      online: true,
      occurred_at: "2026-12-27T09:05:00+03:00",
      received_at: "2026-12-27T09:05:01+03:00",
      temperature_c: 25.4,
      humidity_pct: 52.0,
      dht_ok: true,
      motion: true,
      light_raw: 640,
      light_output: "on",
      window_state: "closed",
      window_reed_ok: true,
      control_mode: "auto",
      pending_command: null,
      last_command_result: null
    },
    "ESP-LAB-01": {
      unit_id: "LAB-01",
      device_id: "ESP-LAB-01",
      name: "وحدة المعمل الذكي",
      room_id: "LAB-101",
      room_label: "معمل 1 (الدور الثاني)",
      reader_id: "RDR-LAB-01",
      online: true,
      occurred_at: "2026-12-27T09:08:00+03:00",
      received_at: "2026-12-27T09:08:01+03:00",
      temperature_c: 24.5,
      humidity_pct: 54.0,
      dht_ok: true,
      motion: true,
      light_raw: 830,
      light_output: "on",
      window_state: "closed",
      window_reed_ok: true,
      control_mode: "auto",
      smoke_raw: 420,
      safety_level: "normal", // normal | warning | critical | sensor_fault
      buzzer_active: false,
      pending_command: null,
      last_command_result: null
    },
    "ESP-WTR-01": {
      unit_id: "WTR-01",
      device_id: "ESP-WTR-01",
      name: "وحدة المياه التجريبية",
      room_id: "SITE-WTR-01",
      room_label: "موقع وحدة المياه التجريبية",
      reader_id: "—",
      online: true,
      occurred_at: "2026-12-27T09:09:58+03:00",
      received_at: "2026-12-27T09:09:59+03:00",
      fill_pct: 62,
      level_sensor_ok: true,
      leak_active: false,
      leak_sensor_ok: true,
      control_mode: "AUTO",     // AUTO | MANUAL
      pump_state: "OFF",        // OFF | RUNNING | LOCKED_LEAK | SAFE_FAULT
      output: "off",            // on | off (electrical drive output only)
      pending_command: null,
      last_command_result: {
        command_id: "CMD-07",
        status: "blocked",
        reason: "leak_active",
        output: "off",
        occurred_at: "2026-12-26T09:10:01+03:00",
        note: "مثال مرجعي سابق: مُنع التشغيل أثناء تسرب نشط"
      }
    }
  },

  alerts: [
    {
      alert_id: "ALT-001",
      device_id: "ESP-WTR-01",
      room_id: "SITE-WTR-01",
      type: "leak",
      severity: "critical",
      title: "تسرب مياه في وحدة المياه التجريبية (WTR-01)",
      message: "رُصد تسرب مياه محليًا؛ أوقفت الوحدة خرج المضخة (OFF) وفعّلت قفل المنع (LOCKED_LEAK) وفق WTR-RULE-05.",
      active: false,
      review_status: "reviewed",
      reviewed_by: "admin01",
      reviewed_at: "2026-12-26T09:20:00+03:00",
      occurred_at: "2026-12-26T09:09:58+03:00",
      received_at: "2026-12-26T09:09:59+03:00",
      target_route: "/units/water"
    },
    {
      alert_id: "ALT-002",
      device_id: "ESP-LAB-01",
      room_id: "LAB-101",
      type: "smoke",
      severity: "warning",
      title: "ارتفاع أولي في مؤشر الدخان بالمعمل (LAB-101)",
      message: "تجاوزت قراءة MQ-2 عتبة التحذير الأولي (smoke_raw: 1320). الإنذار تجريبي أولي لا يحل محل نظام حريق معتمد.",
      active: true,
      review_status: "active",
      reviewed_by: null,
      reviewed_at: null,
      occurred_at: "2026-12-27T09:04:00+03:00",
      received_at: "2026-12-27T09:04:01+03:00",
      target_route: "/units/lab"
    },
    {
      alert_id: "ALT-003",
      device_id: "ESP-CLS-01",
      room_id: "RM-101",
      type: "source_unavailable",
      severity: "warning",
      title: "تعذّر التحقق من المصدر الأكاديمي (Frappe)",
      message: "تعذّر استرجاع قائمة المسجلين لمحاولة ATT-007؛ حُفظت المحاولة للمراجعة بحالة unverified مع استمرار عمل المرافق.",
      active: true,
      review_status: "active",
      reviewed_by: null,
      reviewed_at: null,
      occurred_at: "2026-12-26T09:12:00+03:00",
      received_at: "2026-12-26T09:12:05+03:00",
      target_route: "/academic/attendance"
    }
  ],

  notifications: {
    STU: [
      { id: "NTF-101", severity: "info", title: "قبول تسجيل الحضور", message: "تم تسجيل حضورك في مبادئ تعليم الآلة الساعة 09:00.", occurred_at: "2026-12-26T09:00:00+03:00", route: "/stu/attendance", is_read: true },
      { id: "NTF-102", severity: "info", title: "قبول تسجيل الانصراف", message: "تم تسجيل انصرافك الساعة 11:00 مع بقاء سجل الحضور.", occurred_at: "2026-12-26T11:00:00+03:00", route: "/stu/attendance", is_read: false }
    ],
    LEC: [
      { id: "NTF-201", severity: "info", title: "تحديث كشف الحضور", message: "تم قبول حضور الطالب STU-001 في جلسة SES-001 (الحاضرون: 1).", occurred_at: "2026-12-26T09:00:01+03:00", route: "/lec/sessions/SES-001/attendance", is_read: false },
      { id: "NTF-202", severity: "warning", title: "محاولة تعذّر تحقق", message: "حُفظت محاولة ATT-007 للمراجعة بسبب تعذّر الوصول المؤقت إلى Frappe.", occurred_at: "2026-12-26T09:12:05+03:00", route: "/lec/sessions/SES-001/attendance", is_read: false }
    ]
  },

  auditLogs: [
    { id: "AUD-001", actor: "admin01 (ADM)", action: "auth.login", target: "USR-001", result: "200 OK", detail: "تسجيل دخول ناجح إلى لوحة التحكم", timestamp: "2026-12-27T08:50:00+03:00" },
    { id: "AUD-002", actor: "admin01 (ADM)", action: "card.replace", target: "04A1002E -> 04A1009F", result: "200 OK", detail: "استبدال بطاقة مفقودة للطالب STU-004 مع حفظ التاريخ", timestamp: "2026-12-24T11:20:00+03:00" },
    { id: "AUD-003", actor: "admin01 (ADM)", action: "command.send", target: "ESP-WTR-01 / CMD-07", result: "blocked (leak_active)", detail: "أمر pump_on مُنع محليًا لوجود تسرب نشط (WTR-RULE-05)", timestamp: "2026-12-26T09:10:01+03:00" },
    { id: "AUD-004", actor: "student01 (STU)", action: "access.direct_url", target: "/api/v1/sessions/SES-001/attendance", result: "403 Forbidden", detail: "رفض طلب مباشر لكشف جلسة خارج نطاق الطالب", timestamp: "2026-12-26T10:15:00+03:00" }
  ]
};
