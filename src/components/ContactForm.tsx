"use client";

import { useState } from "react";
import { showToast } from "./Toast";

export default function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) return setError("يرجى إدخال الاسم بالكامل");
    if (!email.trim() || !email.includes("@")) return setError("يرجى إدخال بريد إلكتروني صحيح");
    if (!message.trim()) return setError("يرجى كتابة رسالتك أو استفسارك");

    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || "تعذر إرسال الرسالة، حاول مرة أخرى");
      }
      showToast("تم إرسال رسالتك بنجاح! سيتواصل معك فريق الأنشطة قريباً.");
      setName("");
      setEmail("");
      setPhone("");
      setMessage("");
    } catch (err: any) {
      setError(err.message || "حدث خطأ أثناء الإرسال");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="contact-form-card">
      <form onSubmit={handleSubmit} className="contact-form-fields">
        <div>
          <label className="form-label">الاسم بالكامل</label>
          <input
            className="form-input"
            placeholder="أدخل اسمك بالكامل"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="form-row-2">
          <div>
            <label className="form-label">البريد الإلكتروني</label>
            <input
              type="email"
              className="form-input"
              dir="ltr"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="form-label">رقم الهاتف / الواتساب</label>
            <input
              type="tel"
              className="form-input"
              dir="ltr"
              placeholder="مثال: 01012345678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="form-label">الرسالة</label>
          <textarea
            className="form-textarea"
            placeholder="اكتب استفسارك أو رسالتك هنا..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>
        {error && <div className="er mb-2">{error}</div>}
        <button
          type="submit"
          disabled={loading}
          className="btn-submit"
          style={{ opacity: loading ? 0.7 : 1 }}
        >
          {loading ? (
            <>
              <span className="spinner" /> جاري الإرسال...
            </>
          ) : (
            <>
              إرسال الرسالة <span className="material-symbols-outlined">send</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
