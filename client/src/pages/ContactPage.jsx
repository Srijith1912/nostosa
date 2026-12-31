import { useState } from "react";
import { Link } from "react-router-dom";
import { Bug, Lightbulb, Mail, MessageCircle, Send } from "lucide-react";
import Layout from "../components/Layout";
import { FormError } from "../components/AuthLayout";
import { Button, Card, Chip, Field, Input, Textarea } from "../components/ui";

// The Formspree form and a direct email. Leave a value blank to hide it.
const CONTACT_FORM_URL = "https://formspree.io/f/xzdnblwd";
const ADMIN_EMAIL = "mulupurisrijith@gmail.com";

const TOPICS = [
  { id: "Feedback", icon: MessageCircle },
  { id: "A bug", icon: Bug },
  { id: "An idea", icon: Lightbulb },
  { id: "My data", icon: Mail },
];
const BLANK = { name: "", email: "", topic: "Feedback", message: "" };

export default function ContactPage() {
  const [form, setForm] = useState(BLANK);
  const [status, setStatus] = useState("idle"); // idle | sending | sent | error
  const [error, setError] = useState("");

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email.trim() || !form.message.trim()) {
      setError("Add your email and a message.");
      return;
    }
    setStatus("sending");
    setError("");
    try {
      const res = await fetch(CONTACT_FORM_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setStatus("sent");
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data?.errors?.[0]?.message || "That didn't go through. Try again.");
        setStatus("error");
      }
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
      setStatus("error");
    }
  };

  const first = form.name.trim().split(" ")[0];

  return (
    <Layout>
      <div className="mx-auto w-full max-w-[720px] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
        <h1 className="font-display text-[34px] font-bold leading-tight tracking-[-0.02em] sm:text-[42px]">Say hello</h1>
        <p className="mt-2 leading-relaxed text-text-2">
          A bug, an idea, or a trip story: one person builds Nostosa, and every message gets read.
        </p>

        <Card as="section" aria-label="Send a message" className="mt-8 p-5 sm:p-6">
          {status === "sent" ? (
            <div role="status" className="py-6 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal/[0.16] text-teal-soft light:text-teal-deep">
                <Send size={22} aria-hidden="true" />
              </span>
              <h2 className="mt-4 font-display text-xl font-semibold">Message sent</h2>
              <p className="mt-1.5 text-sm text-text-2">Thanks{first ? `, ${first}` : ""}. You&rsquo;ll hear back within a day or two.</p>
              <Button
                variant="ghost"
                className="mt-4"
                onClick={() => {
                  setForm(BLANK);
                  setStatus("idle");
                }}
              >
                Send another
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">What&rsquo;s it about?</legend>
                <div className="flex flex-wrap gap-2">
                  {TOPICS.map((t) => (
                    <Chip
                      key={t.id}
                      variant="filter"
                      icon={t.icon}
                      selected={form.topic === t.id}
                      aria-pressed={form.topic === t.id}
                      onClick={() => setForm((f) => ({ ...f, topic: t.id }))}
                    >
                      {t.id}
                    </Chip>
                  ))}
                </div>
              </fieldset>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Name" id="name" hint="Optional">
                  <Input id="name" name="name" autoComplete="name" value={form.name} onChange={update} placeholder="Your name" />
                </Field>
                <Field label="Email" id="email">
                  <Input id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={update} placeholder="you@example.com" />
                </Field>
              </div>
              <Field label="Message" id="message">
                <Textarea
                  id="message"
                  name="message"
                  rows={6}
                  value={form.message}
                  onChange={update}
                  placeholder={form.topic === "A bug" ? "What happened, and on which page?" : form.topic === "My data" ? "A copy of my data, or delete my account?" : "What's on your mind?"}
                />
              </Field>
              <FormError>{error}</FormError>
              <Button type="submit" size="lg" icon={Send} disabled={status === "sending"} className="w-full sm:w-auto">
                {status === "sending" ? "Sending…" : "Send message"}
              </Button>
            </form>
          )}
        </Card>

        <div className="mt-4 text-sm text-text-2">
          {ADMIN_EMAIL && (
            <p>
              Rather email? Write to{" "}
              <a href={`mailto:${ADMIN_EMAIL}`} className="inline-flex min-h-[44px] items-center font-semibold text-amber-soft hover:underline underline-offset-4 light:text-amber-deep">
                {ADMIN_EMAIL}
              </a>
            </p>
          )}
          <p>
            How your data is handled: <Link to="/privacy" className="inline-flex min-h-[44px] items-center font-semibold text-amber-soft hover:underline underline-offset-4 light:text-amber-deep">Privacy</Link>
          </p>
        </div>
      </div>
    </Layout>
  );
}
