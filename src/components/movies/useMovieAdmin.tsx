import Backdrop from "@mui/material/Backdrop";
import CircularProgress from "@mui/material/CircularProgress";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { api, toApiError, type Movie } from "../../api";
import { useAppDispatch, useIsAdmin } from "../../store/hooks";
import { notify } from "../../store/notificationsSlice";
import ConfirmDialog from "../ConfirmDialog";

const MovieFormDialog = lazy(() => import("./MovieFormDialog"));

type OpenDialog = { kind: "form"; movie: Movie | null } | { kind: "delete"; movie: Movie } | null;

interface MovieAdminOptions {
  /** A movie was added or changed. */
  onSaved: (movie: Movie) => void;
  /** A movie is gone (deleted now, or found to be deleted already). */
  onDeleted: (movie: Movie) => void;
}

export interface MovieAdmin {
  /** Whether to show the admin controls at all. The server enforces this independently. */
  isAdmin: boolean;
  add: () => void;
  edit: (movie: Movie) => void;
  /** Asks for confirmation first. */
  remove: (movie: Movie) => void;
  /** Render this once in the page; it holds whichever dialog is open. */
  dialogs: ReactNode;
}

/** The admin's add / edit / delete flows with their dialogs and toasts, shared by the pages that offer them. */
export function useMovieAdmin({ onSaved, onDeleted }: MovieAdminOptions): MovieAdmin {
  const isAdmin = useIsAdmin();
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState<OpenDialog>(null);
  const [deleting, setDeleting] = useState(false);
  const close = () => setOpen(null);

  const confirmDelete = async (movie: Movie) => {
    setDeleting(true);
    try {
      await api.deleteMovie(movie.movieId);
      dispatch(notify(`“${movie.title}” was deleted.`, "success"));
      close();
      onDeleted(movie);
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 404) {
        dispatch(notify(`“${movie.title}” had already been deleted.`, "info"));
        close();
        onDeleted(movie);
      } else if (apiError.status !== 401) {
        // A 401 has already ended the session and said so.
        dispatch(notify(`“${movie.title}” could not be deleted. ${apiError.message}`, "error"));
      }
    } finally {
      setDeleting(false);
    }
  };

  let dialogs: ReactNode = null;
  // Losing admin rights (say, the session expiring) closes whatever was open.
  if (isAdmin && open?.kind === "form") {
    dialogs = (
      <Suspense
        fallback={
          <Backdrop open sx={{ zIndex: "modal" }}>
            <CircularProgress aria-label="Opening the form" />
          </Backdrop>
        }
      >
        <MovieFormDialog
          movie={open.movie}
          onClose={close}
          onSaved={(saved, created) => {
            dispatch(notify(created ? `“${saved.title}” was added to the catalogue.` : `“${saved.title}” was updated.`, "success"));
            close();
            onSaved(saved);
          }}
        />
      </Suspense>
    );
  } else if (isAdmin && open?.kind === "delete") {
    const { movie } = open;
    dialogs = (
      <ConfirmDialog
        title={`Delete “${movie.title}”?`}
        confirmLabel="Delete movie"
        pendingLabel="Deleting…"
        pending={deleting}
        onConfirm={() => void confirmDelete(movie)}
        onCancel={close}
      >
        The movie will be removed from the catalogue for everyone. This cannot be undone.
      </ConfirmDialog>
    );
  }

  return {
    isAdmin,
    add: () => setOpen({ kind: "form", movie: null }),
    edit: (movie) => setOpen({ kind: "form", movie }),
    remove: (movie) => setOpen({ kind: "delete", movie }),
    dialogs,
  };
}
