import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { Link as RouterLink, useLocation } from "react-router";
import { toApiError, type Credentials } from "../api";
import AuthCard from "../components/AuthCard";
import PasswordField from "../components/PasswordField";
import { login } from "../store/authSlice";
import { useAppDispatch } from "../store/hooks";
import { notify } from "../store/notificationsSlice";
import { focusFirstError, pageTitle } from "../utils/forms";
import { hasErrors, validateLogin } from "../utils/validation";

export default function LoginPage() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const [values, setValues] = useState<Credentials>({ username: "", password: "" });
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const credentials: Credentials = { username: values.username.trim(), password: values.password };
  // Errors appear after the first attempt and then update as the user types.
  const errors = submitted ? validateLogin(credentials) : {};

  const change = (field: keyof Credentials) => (event: ChangeEvent<HTMLInputElement>) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    const problems = validateLogin(credentials);
    if (hasErrors(problems)) {
      focusFirstError(event.currentTarget, problems);
      return;
    }

    setPending(true);
    setServerError(null);
    try {
      const user = await dispatch(login(credentials));
      // The GuestOnly route guard now moves on to the page the user came from.
      dispatch(notify(`Welcome back, ${user.firstName || user.username}.`, "success"));
    } catch (error) {
      setServerError(toApiError(error).message);
      setPending(false);
    }
  };

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Log in to keep your watchlist."
      footer={
        <>
          New here?{" "}
          <Link component={RouterLink} to="/register" state={location.state}>
            Create an account
          </Link>
        </>
      }
    >
      <title>{pageTitle("Log in")}</title>
      <Stack component="form" onSubmit={submit} noValidate spacing={2.5} aria-label="Log in">
        {serverError ? <Alert severity="error">{serverError}</Alert> : null}
        <TextField
          name="username"
          label="Username"
          value={values.username}
          onChange={change("username")}
          error={Boolean(errors.username)}
          helperText={errors.username}
          autoComplete="username"
          autoCapitalize="none"
          autoFocus
          required
          fullWidth
        />
        <PasswordField
          name="password"
          label="Password"
          value={values.password}
          onChange={change("password")}
          error={Boolean(errors.password)}
          helperText={errors.password}
          autoComplete="current-password"
          required
          fullWidth
        />
        <Button type="submit" variant="contained" size="large" disabled={pending} fullWidth>
          {pending ? "Logging in…" : "Log in"}
        </Button>
      </Stack>
    </AuthCard>
  );
}
