import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Download, LogOut, Pencil, Trash2 } from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import * as authService from "../services/authService";
import Layout from "../components/Layout";
import DeleteAccountDialog from "../components/settings/DeleteAccountDialog";
import InstallApp from "../components/settings/InstallApp";
import UsernameForm from "../components/settings/UsernameForm";
import BlockedList from "../components/settings/BlockedList";
import PrivacyForm from "../components/settings/PrivacyForm";
import { PasswordInput } from "../components/AuthLayout";
import { Avatar, Button, Card, Field, Input, Segmented, useTheme } from "../components/ui";
import { evaluatePassword, passwordIsValid } from "../utils/passwordRules";
import useEmailCheck from "../utils/useEmailCheck";

// Settings (docs/DESIGN_SYSTEM.md §6.6): one 720px column of cards.

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage is off: the choice lasts until the page is left
  }
};

function Section({ title, text, children, className = "" }) {
  return (
    <Card as="section" className={`p-5 sm:p-6 ${className}`}>
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {text && <p className="mt-1 text-sm text-text-2">{text}</p>}
      <div className="mt-5">{children}</div>
    </Card>
  );
}

function Message({ msg }) {
  if (!msg.text) return null;
  const error = msg.type === "error";
  return (
    <p role={error ? "alert" : "status"} className={`text-sm font-medium ${error ? "text-coral-soft light:text-coral-deep" : "text-teal-soft light:text-teal-deep"}`}>
      {msg.text}
    </p>
  );
}

function Rules({ results }) {
  return (
    <ul aria-label="Password rules" className="mt-3 grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
      {results.map((rule) => (
        <li key={rule.id} className={`flex items-center gap-2 text-[13px] ${rule.passed ? "text-teal-soft light:text-teal-deep" : "text-text-muted"}`}>
          <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ${rule.passed ? "bg-teal text-teal-ink" : "border border-line"}`}>
            {rule.passed && <Check size={12} strokeWidth={3} aria-hidden="true" />}
          </span>
          {rule.label}
          <span className="sr-only">{rule.passed ? ", done" : ", not yet"}</span>
        </li>
      ))}
    </ul>
  );
}

// Choices kept in this browser: theme, temperature unit, the profile globe
function Preferences() {
  const { theme, setTheme } = useTheme();
  const [unit, setUnit] = useState(() => (read("nostosa:tempUnit") === "F" ? "F" : "C"));
  const [globe, setGlobe] = useState(() => read("nostosa:globe") || "auto");
  const row = "flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between";
  return (
    <div className="space-y-5">
      <div className={row}>
        <div>
          <p className="font-semibold">Theme</p>
          <p className="text-[13px] text-text-2">Night is the default. Daybreak is the light one.</p>
        </div>
        <Segmented label="Theme" className="w-full sm:w-[300px]" options={[{ value: "dark", label: "Night" }, { value: "light", label: "Daybreak" }]} value={theme} onChange={setTheme} />
      </div>
      <div className={row}>
        <div>
          <p className="font-semibold">Temperature</p>
          <p className="text-[13px] text-text-2">For trip forecasts.</p>
        </div>
        <Segmented
          label="Temperature unit"
          className="w-full sm:w-[300px]"
          options={[{ value: "C", label: "°C" }, { value: "F", label: "°F" }]}
          value={unit}
          onChange={(v) => {
            setUnit(v);
            write("nostosa:tempUnit", v);
          }}
        />
      </div>
      <div className={row}>
        <div>
          <p className="font-semibold">Profile globe</p>
          <p className="text-[13px] text-text-2">Whether it turns by itself. Auto follows your device's reduce-motion setting.</p>
        </div>
        <Segmented
          label="Profile globe"
          className="w-full sm:w-[300px]"
          options={[{ value: "auto", label: "Auto" }, { value: "on", label: "Turns" }, { value: "off", label: "Still" }]}
          value={globe}
          onChange={(v) => {
            setGlobe(v);
            write("nostosa:globe", v === "auto" ? null : v);
          }}
        />
      </div>
      <p className="text-[13px] text-text-muted">These are saved in this browser only.</p>
    </div>
  );
}

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdMsg, setPwdMsg] = useState({ type: "", text: "" });

  const [emailPwd, setEmailPwd] = useState("");
  const [newEmail, setNewEmail] = useState(user?.email || "");
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailMsg, setEmailMsg] = useState({ type: "", text: "" });
  const emailCheck = useEmailCheck(newEmail, { current: user?.email });

  const [dataBusy, setDataBusy] = useState(false);
  const [dataMsg, setDataMsg] = useState({ type: "", text: "" });
  const [deleting, setDeleting] = useState(false);

  const ruleResults = useMemo(() => evaluatePassword(newPwd), [newPwd]);
  const allRulesPassed = passwordIsValid(newPwd);
  const passwordsMatch = newPwd.length > 0 && newPwd === confirmPwd;

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwdMsg({ type: "", text: "" });
    if (!currentPwd || !newPwd || !confirmPwd) {
      setPwdMsg({ type: "error", text: "Fill in all three boxes." });
      return;
    }
    if (!allRulesPassed) {
      setPwdMsg({ type: "error", text: "The new password doesn't meet the rules yet." });
      return;
    }
    if (!passwordsMatch) {
      setPwdMsg({ type: "error", text: "The new passwords don't match." });
      return;
    }
    setPwdLoading(true);
    try {
      await authService.changePassword(currentPwd, newPwd);
      setPwdMsg({ type: "success", text: "Password changed. You're still logged in." });
      setCurrentPwd("");
      setNewPwd("");
      setConfirmPwd("");
    } catch (err) {
      setPwdMsg({ type: "error", text: err.response?.data?.message || "Couldn't change the password. Try again." });
    } finally {
      setPwdLoading(false);
    }
  };

  const handleEmailChange = async (e) => {
    e.preventDefault();
    setEmailMsg({ type: "", text: "" });
    if (!emailPwd || !newEmail) {
      setEmailMsg({ type: "error", text: "Enter the new email and your password." });
      return;
    }
    if (newEmail === user?.email) {
      setEmailMsg({ type: "error", text: "That's already your email." });
      return;
    }
    setEmailLoading(true);
    try {
      await authService.changeEmail(emailPwd, newEmail);
      setEmailMsg({ type: "success", text: "Email changed." });
      setEmailPwd("");
    } catch (err) {
      setEmailMsg({ type: "error", text: err.response?.data?.message || "Couldn't change the email. Try again." });
    } finally {
      setEmailLoading(false);
    }
  };

  const handleDownload = async () => {
    setDataBusy(true);
    setDataMsg({ type: "", text: "" });
    try {
      const blob = await authService.downloadMyData();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `nostosa-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDataMsg({ type: "success", text: "Downloaded. Look in your downloads folder." });
    } catch {
      setDataMsg({ type: "error", text: "Couldn't get your data. Try again." });
    } finally {
      setDataBusy(false);
    }
  };

  if (!user) {
    return (
      <Layout>
        <p role="status" className="flex flex-1 items-center justify-center text-text-2">Loading…</p>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mx-auto w-full max-w-[720px] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
        <h1 className="font-display text-[34px] font-bold leading-tight tracking-[-0.02em] sm:text-[42px]">Settings</h1>
        <p className="mt-1 text-text-2">Your login, your data and how Nostosa looks.</p>

        <div className="mt-8 space-y-5">
          <Card as="section" aria-label="Your account" className="flex flex-wrap items-center gap-4 p-5 sm:p-6">
            <Avatar name={user.name} src={user.profilePicture} seed={user.id} size={44} />
            <div className="min-w-0 flex-1 basis-[170px]">
              <p className="truncate font-semibold">{user.name}</p>
              <p className="truncate text-sm text-text-2">{user.username ? `@${user.username} · ` : ""}{user.email}</p>
            </div>
            <Button as={Link} to={`/profile/${user.id}`} variant="secondary" icon={Pencil}>Your profile</Button>
          </Card>

          <Section title="Username" text="Your @tag. It shows on your profile, and people use it to invite you to groups.">
            <UsernameForm />
          </Section>

          <Section title="Preferences">
            <Preferences />
          </Section>

          <Section title="Install the app" text="Put Nostosa on your home screen. It opens like an app, and trips you've loaded open without a connection.">
            <InstallApp />
          </Section>

          <Section title="Change password" text="Pick one you don't use anywhere else.">
            <form onSubmit={handlePasswordChange} noValidate className="space-y-4">
              <Field label="Current password" id="current-password">
                <PasswordInput id="current-password" autoComplete="current-password" value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} />
              </Field>
              <Field label="New password" id="new-password">
                <PasswordInput id="new-password" autoComplete="new-password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} />
                <Rules results={ruleResults} />
              </Field>
              <Field
                label="New password again"
                id="confirm-password"
                error={confirmPwd.length > 0 && !passwordsMatch ? "The passwords don't match." : ""}
                ok={confirmPwd.length > 0 && passwordsMatch ? "They match" : ""}
              >
                <PasswordInput id="confirm-password" autoComplete="new-password" value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} />
              </Field>
              <Message msg={pwdMsg} />
              <Button type="submit" disabled={pwdLoading}>{pwdLoading ? "Changing…" : "Change password"}</Button>
            </form>
          </Section>

          <Section title="Change email" text="Used to log in. Confirm it with your password.">
            <form onSubmit={handleEmailChange} noValidate className="space-y-4">
              <Field label="New email" id="new-email" error={emailCheck.error} hint={emailCheck.hint} ok={emailCheck.ok}>
                <Input id="new-email" type="email" autoComplete="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} {...emailCheck.box} />
              </Field>
              <Field label="Your password" id="email-password">
                <PasswordInput id="email-password" autoComplete="current-password" value={emailPwd} onChange={(e) => setEmailPwd(e.target.value)} />
              </Field>
              <Message msg={emailMsg} />
              <Button type="submit" disabled={emailLoading}>{emailLoading ? "Changing…" : "Change email"}</Button>
            </form>
          </Section>

          <Section title="Privacy" text="Who sees your trips, posts and passport.">
            <PrivacyForm />
          </Section>

          <Section title="Blocked accounts" text="They can't see your posts, comments or chat messages, and you don't see theirs.">
            <BlockedList />
          </Section>
          <Section title="Your data" text="A copy of your profile, trips, posts and comments, as a file you can keep (JSON).">
            <div className="space-y-3">
              <Button variant="secondary" icon={Download} onClick={handleDownload} disabled={dataBusy}>
                {dataBusy ? "Getting it ready…" : "Download my data"}
              </Button>
              <Message msg={dataMsg} />
            </div>
          </Section>

          <Section title="Log out" text="Logs you out on this device and clears the trips kept here for offline use. Your trips and posts stay on your account.">
            <Button
              variant="secondary"
              icon={LogOut}
              onClick={() => {
                logout();
                navigate("/");
              }}
            >
              Log out
            </Button>
          </Section>

          <Section title="Delete account" text="Deletes your account, trips, posts, comments and likes for good. You'll be asked to confirm.">
            <Button variant="secondary" icon={Trash2} onClick={() => setDeleting(true)} className="!text-coral-soft light:!text-coral-deep">
              Delete my account
            </Button>
          </Section>
        </div>
      </div>
      {deleting && (
        <DeleteAccountDialog
          user={user}
          onClose={() => setDeleting(false)}
          onDone={() => {
            logout();
            navigate("/", { replace: true });
          }}
        />
      )}
    </Layout>
  );
}
