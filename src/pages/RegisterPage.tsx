import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { Link as RouterLink, useLocation } from "react-router";
import { toApiError } from "../api";
import AuthCard from "../components/AuthCard";
import PasswordField from "../components/PasswordField";
import { register } from "../store/authSlice";
import { useAppDispatch } from "../store/hooks";
import { notify } from "../store/notificationsSlice";
import { focusFirstError, pageTitle } from "../utils/forms";
import { hasErrors, splitServerErrors, validateRegistration, type FieldErrors, type RegistrationForm } from "../utils/validation";

const EMPTY: RegistrationForm = { firstName: "", lastName: "", username: "", password: "", confirmPassword: "" };
const SERVER_FIELDS = ["firstName", "lastName", "username", "password"] as const;

export default function RegisterPage() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const [values, setValues] = useState<RegistrationForm>(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [serverErrors, setServerErrors] = useState<{ fields: FieldErrors<RegistrationForm>; other: string[] }>({
    fields: {},
    other: [],
  });

  const form: RegistrationForm = { ...values, username: values.username.trim() };
  // Errors appear after the first attempt and then update as the user types.
  const clientErrors = submitted ? validateRegistration(form) : {};
  const errorOf = (field: keyof RegistrationForm) => clientErrors[field] ?? serverErrors.fields[field];

  const change = (field: keyof RegistrationForm) => (event: ChangeEvent<HTMLInputElement>) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    // What the server said about the old value no longer applies.
    setServerErrors((current) => {
      if (!current.fields[field]) return current;
      const fields = { ...current.fields };
      delete fields[field];
      return { ...current, fields };
    });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    setSubmitted(true);
    const problems = validateRegistration(form);
    if (hasErrors(problems)) {
      focusFirstError(formElement, problems);
      return;
    }

    setPending(true);
    setServerErrors({ fields: {}, other: [] });
    try {
      const user = await dispatch(
        register({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          username: form.username,
          password: form.password,
        }),
      );
      // The new account is logged in; the GuestOnly route guard now moves on.
      dispatch(notify(`Your account is ready. Welcome, ${user.firstName || user.username}!`, "success"));
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 409) {
        setServerErrors({ fields: { username: "That username is already taken" }, other: [] });
        focusFirstError(formElement, { username: true });
      } else if (apiError.status === 400) {
        const { fieldErrors, other } = splitServerErrors<RegistrationForm>(apiError.message, SERVER_FIELDS);
        setServerErrors({ fields: fieldErrors, other });
      } else {
        setServerErrors({ fields: {}, other: [apiError.message] });
      }
      setPending(false);
    }
  };

  const field = (name: keyof RegistrationForm, fallbackHelp?: string) => ({
    name,
    value: values[name],
    onChange: change(name),
    error: Boolean(errorOf(name)),
    helperText: errorOf(name) ?? fallbackHelp,
    required: true,
    fullWidth: true,
  });

  return (
    <AuthCard
      title="Join the club"
      subtitle="An account lets you keep a watchlist."
      footer={
        <>
          Already have an account?{" "}
          <Link component={RouterLink} to="/login" state={location.state}>
            Log in
          </Link>
        </>
      }
    >
      <title>{pageTitle("Create an account")}</title>
      <Stack component="form" onSubmit={submit} noValidate spacing={2.5} aria-label="Create an account">
        {serverErrors.other.length > 0 ? <Alert severity="error">{serverErrors.other.join(". ")}</Alert> : null}
        <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
          <TextField {...field("firstName")} label="First name" autoComplete="given-name" autoFocus />
          <TextField {...field("lastName")} label="Last name" autoComplete="family-name" />
        </Box>
        <TextField
          {...field("username", "3-30 characters: letters, digits, dot, underscore or dash")}
          label="Username"
          autoComplete="username"
          autoCapitalize="none"
        />
        <PasswordField {...field("password", "At least 6 characters")} label="Password" autoComplete="new-password" />
        <PasswordField {...field("confirmPassword")} label="Repeat password" autoComplete="new-password" />
        <Button type="submit" variant="contained" size="large" disabled={pending} fullWidth>
          {pending ? "Creating your account…" : "Create account"}
        </Button>
      </Stack>
    </AuthCard>
  );
}
