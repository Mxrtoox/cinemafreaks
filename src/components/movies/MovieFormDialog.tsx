import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import { useTheme } from "@mui/material/styles";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { useId, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { api, toApiError, type Movie, type MovieInput } from "../../api";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { parseIsoDate, toIsoDate } from "../../utils/dates";
import { focusFirstError } from "../../utils/forms";
import { hasErrors, LIMITS, normalizeMovie, splitServerErrors, validateMovie, type FieldErrors } from "../../utils/validation";
import MoviePoster from "./MoviePoster";

type TextFields = Omit<MovieInput, "releaseDate">;
const SERVER_FIELDS = ["title", "director", "releaseDate", "imdbLink", "imgSrc", "desc"] as const;

interface MovieFormDialogProps {
  /** The movie to edit, or null to add a new one. */
  movie: Movie | null;
  onClose: () => void;
  /** Called with the movie as the server stored it. */
  onSaved: (saved: Movie, created: boolean) => void;
}

/**
 * The admin's add/edit form. Mount it to open it; it starts from `movie` each time.
 * Loaded on demand, which keeps the date picker out of everybody else's bundle.
 */
export default function MovieFormDialog({ movie, onClose, onSaved }: MovieFormDialogProps) {
  const fullScreen = useMediaQuery(useTheme().breakpoints.down("sm"));
  const formId = useId();
  const titleId = useId();
  const titleInput = useRef<HTMLInputElement>(null);

  const [text, setText] = useState<TextFields>({
    title: movie?.title ?? "",
    director: movie?.director ?? "",
    imdbLink: movie?.imdbLink ?? "",
    imgSrc: movie?.imgSrc ?? "",
    desc: movie?.desc ?? "",
  });
  // The picker works with Date objects; they are local calendar days and are
  // turned back into YYYY-MM-DD without going through UTC.
  const [date, setDate] = useState<Date | null>(() => parseIsoDate(movie?.releaseDate));
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [serverErrors, setServerErrors] = useState<{ fields: FieldErrors<MovieInput>; other: string[] }>({ fields: {}, other: [] });

  const values: MovieInput = normalizeMovie({
    ...text,
    // The picker reports an impossible date (31/02) as an invalid Date: keep that distinguishable from "empty".
    releaseDate: date === null ? "" : toIsoDate(date) || "invalid",
  });
  // Errors appear after the first attempt and then update as the user types.
  const clientErrors = submitted ? validateMovie(values) : {};
  const errorOf = (field: keyof MovieInput) => clientErrors[field] ?? serverErrors.fields[field];
  const forgetServerError = (field: keyof MovieInput) => {
    setServerErrors((current) => {
      if (!current.fields[field]) return current;
      const fields = { ...current.fields };
      delete fields[field];
      return { ...current, fields };
    });
  };

  const previewSrc = useDebouncedValue(values.imgSrc, 400);

  const change = (field: keyof TextFields) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setText((current) => ({ ...current, [field]: event.target.value }));
    forgetServerError(field);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    const problems = validateMovie(values);
    if (hasErrors(problems)) {
      focusFirstError(event.currentTarget, problems);
      return;
    }

    setPending(true);
    setServerErrors({ fields: {}, other: [] });
    try {
      const saved = movie ? await api.updateMovie(movie.movieId, values) : await api.createMovie(values);
      onSaved(saved, movie === null);
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 400) {
        const { fieldErrors, other } = splitServerErrors<MovieInput>(apiError.message, SERVER_FIELDS);
        setServerErrors({ fields: fieldErrors, other });
      } else if (apiError.status === 404) {
        setServerErrors({ fields: {}, other: ["This movie no longer exists. Somebody may have deleted it."] });
      } else {
        setServerErrors({ fields: {}, other: [apiError.message] });
      }
      setPending(false);
    }
  };

  const field = (name: keyof TextFields, help?: string) => ({
    name,
    value: text[name],
    onChange: change(name),
    error: Boolean(errorOf(name)),
    helperText: errorOf(name) ?? help,
    fullWidth: true,
  });

  return (
    <Dialog
      open
      onClose={pending ? undefined : onClose}
      fullScreen={fullScreen}
      maxWidth="md"
      fullWidth
      aria-labelledby={titleId}
      // `autoFocus` runs while the dialog is still hidden by its fade-in, where focusing is a no-op.
      slotProps={{ transition: { onEntering: () => titleInput.current?.focus() } }}
    >
      <DialogTitle id={titleId}>{movie ? `Edit “${movie.title}”` : "Add a movie"}</DialogTitle>
      <DialogContent dividers>
        <Box sx={{ display: "grid", gap: { xs: 2.5, md: 4 }, gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) 230px" }, alignItems: "start" }}>
          <Box component="form" id={formId} onSubmit={submit} noValidate sx={{ display: "grid", gap: 2.5, minWidth: 0 }}>
            {serverErrors.other.length > 0 ? <Alert severity="error">{serverErrors.other.join(". ")}</Alert> : null}
            <TextField {...field("title")} label="Title" required inputRef={titleInput} slotProps={{ htmlInput: { maxLength: LIMITS.title } }} />
            <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "minmax(0, 1fr) 210px" } }}>
              <TextField {...field("director")} label="Director" required slotProps={{ htmlInput: { maxLength: LIMITS.director } }} />
              <LocalizationProvider dateAdapter={AdapterDateFns}>
                <DatePicker
                  label="Release date"
                  format="dd/MM/yyyy"
                  value={date}
                  onChange={(next) => {
                    setDate(next);
                    forgetServerError("releaseDate");
                  }}
                  slotProps={{
                    textField: {
                      name: "releaseDate",
                      required: true,
                      fullWidth: true,
                      error: Boolean(errorOf("releaseDate")),
                      helperText: errorOf("releaseDate") ?? "Day / month / year",
                    },
                  }}
                />
              </LocalizationProvider>
            </Box>
            <TextField
              {...field("imdbLink", "Optional. The movie's page on IMDb.")}
              label="IMDb link"
              type="url"
              placeholder="https://www.imdb.com/title/…"
            />
            <TextField
              {...field("imgSrc", "Optional. A link to an image, or a path such as /assets/images/poster.jpg.")}
              label="Poster image"
              placeholder="https://… or /assets/images/…"
            />
            <TextField
              {...field("desc", `${text.desc.trim().length} / ${LIMITS.desc}`)}
              label="Description"
              multiline
              minRows={4}
              maxRows={10}
            />
          </Box>

          <Box component="figure" sx={{ m: 0, gridRow: { xs: 1, md: "auto" }, width: { xs: 130, md: "auto" }, mx: { xs: "auto", md: 0 } }}>
            <MoviePoster title={values.title || "Untitled"} src={previewSrc} eager />
            <Typography component="figcaption" variant="caption" color="text.secondary" sx={{ display: "block", mt: 1, textAlign: { xs: "center", md: "left" } }}>
              Poster preview. Without an image, or if it cannot be loaded, the generated poster is used.
            </Typography>
          </Box>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={pending} color="inherit">
          Cancel
        </Button>
        <Button type="submit" form={formId} variant="contained" disabled={pending}>
          {pending ? "Saving…" : movie ? "Save changes" : "Add movie"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
