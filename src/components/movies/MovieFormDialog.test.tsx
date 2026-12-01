import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { api, ApiError, type Movie } from "../../api";
import { inception } from "../../test/fixtures";
import { adminUser } from "../../test/jwt";
import { renderApp } from "../../test/render";
import MovieFormDialog from "./MovieFormDialog";

vi.mock("../../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api")>()),
  api: { createMovie: vi.fn(), updateMovie: vi.fn() },
}));

const onClose = vi.fn();
const onSaved = vi.fn();

function open(movie: Movie | null) {
  const view = renderApp(<MovieFormDialog movie={movie} onClose={onClose} onSaved={onSaved} />, { user: adminUser });
  const dialog = screen.getByRole("dialog");
  // Focus starts in the title field as soon as the dialog opens.
  expect(within(dialog).getByLabelText(/^Title/)).toHaveFocus();
  return { ...view, dialog, field: (name: RegExp) => within(dialog).getByLabelText(name, { selector: "input, textarea" }) };
}

/** Types into the date picker's day / month / year sections. */
async function typeDate(user: ReturnType<typeof renderApp>["user"], digits: string) {
  await user.click(screen.getByRole("spinbutton", { name: "Day" }));
  await user.keyboard(digits);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("adding a movie", () => {
  test("requires title, director and release date, and does not call the server without them", async () => {
    const { user, dialog } = open(null);
    expect(within(dialog).getByRole("heading", { name: "Add a movie" })).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Add movie" }));

    expect(within(dialog).getByText("Enter the title")).toBeInTheDocument();
    expect(within(dialog).getByText("Enter the director")).toBeInTheDocument();
    expect(within(dialog).getByText("Enter the release date")).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^Title/)).toHaveFocus();
    expect(api.createMovie).not.toHaveBeenCalled();
  });

  test("rejects links the server would reject", async () => {
    const { user, dialog, field } = open(null);

    await user.type(field(/^IMDb link/), "imdb.com/title/tt0113277");
    await user.type(field(/^Poster image/), "posters/heat.jpg");
    await user.click(within(dialog).getByRole("button", { name: "Add movie" }));

    expect(within(dialog).getByText("Must be a link starting with http:// or https://")).toBeInTheDocument();
    expect(within(dialog).getByText("Must be an http(s) link or a path starting with /")).toBeInTheDocument();
  });

  test("sends trimmed values with the date as YYYY-MM-DD and reports the saved movie", async () => {
    const saved: Movie = { movieId: 9, title: "Heat", director: "Michael Mann", releaseDate: "1995-12-15", imdbLink: "", imgSrc: "", desc: "" };
    vi.mocked(api.createMovie).mockResolvedValue(saved);
    const { user, dialog, field } = open(null);

    await user.type(field(/^Title/), "  Heat ");
    await user.type(field(/^Director/), "Michael Mann");
    await typeDate(user, "15121995");
    await user.click(within(dialog).getByRole("button", { name: "Add movie" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved, true));
    expect(api.createMovie).toHaveBeenCalledExactlyOnceWith({
      title: "Heat",
      director: "Michael Mann",
      releaseDate: "1995-12-15",
      imdbLink: "",
      imgSrc: "",
      desc: "",
    });
  });

  test.each([
    ["a half-typed date", "1512", "Enter the release date"],
    ["a date that does not exist", "31022020", "Enter a valid date"],
  ])("%s is not sent", async (_, digits, message) => {
    const { user, dialog, field } = open(null);

    await user.type(field(/^Title/), "Heat");
    await user.type(field(/^Director/), "Michael Mann");
    await typeDate(user, digits);
    await user.click(within(dialog).getByRole("button", { name: "Add movie" }));

    expect(within(dialog).getByText(message)).toBeInTheDocument();
    expect(api.createMovie).not.toHaveBeenCalled();
  });

  test("the poster preview follows the title and the image field", async () => {
    const { user, dialog, field } = open(null);
    const preview = within(dialog).getByRole("figure");
    expect(within(preview).getByRole("img", { name: "Placeholder poster for Untitled" })).toBeInTheDocument();

    await user.type(field(/^Title/), "Heat");
    expect(within(preview).getByRole("img", { name: "Placeholder poster for Heat" })).toHaveTextContent("H");

    await user.type(field(/^Poster image/), "/assets/images/heat.jpg");
    const image = await within(preview).findByRole("img", { name: "Poster of Heat" });
    expect(image).toHaveAttribute("src", "/assets/images/heat.jpg");

    // A broken image falls back to the generated poster.
    fireEvent.error(image);
    expect(within(preview).getByRole("img", { name: "Placeholder poster for Heat" })).toBeInTheDocument();
  });
});

describe("editing a movie", () => {
  test("starts from the movie and saves with PUT semantics, keeping the date intact", async () => {
    vi.mocked(api.updateMovie).mockImplementation(async (id, input) => ({ movieId: id, ...input }));
    const { user, dialog, field } = open(inception);

    expect(within(dialog).getByRole("heading", { name: "Edit “Inception”" })).toBeInTheDocument();
    expect(field(/^Title/)).toHaveValue("Inception");
    expect(field(/^Director/)).toHaveValue("Christopher Nolan");
    expect(dialog.querySelector('input[name="releaseDate"]')).toHaveValue("23/07/2010");

    await user.clear(field(/^Title/));
    await user.type(field(/^Title/), "Inception (IMAX)");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ movieId: 1, title: "Inception (IMAX)" }), false));
    expect(api.updateMovie).toHaveBeenCalledExactlyOnceWith(1, {
      title: "Inception (IMAX)",
      director: inception.director,
      releaseDate: "2010-07-23",
      imdbLink: inception.imdbLink,
      imgSrc: inception.imgSrc,
      desc: inception.desc,
    });
  });

  test("server validation messages are shown next to the fields they name", async () => {
    vi.mocked(api.updateMovie).mockRejectedValue(new ApiError(400, "title must be at most 200 characters; imgSrc must be an http(s) URL or a path starting with /"));
    const { user, dialog, field } = open(inception);

    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    expect(await within(dialog).findByText("Must be at most 200 characters")).toBeInTheDocument();
    expect(within(dialog).getByText("Must be an http(s) URL or a path starting with /")).toBeInTheDocument();
    expect(field(/^Title/)).toBeInvalid();
    expect(within(dialog).getByRole("button", { name: "Save changes" })).toBeEnabled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  test("other server errors are shown at the top of the form", async () => {
    vi.mocked(api.updateMovie).mockRejectedValue(new ApiError(403, "Administrator rights required"));
    const { user, dialog } = open(inception);

    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Administrator rights required");
  });

  test("buttons are disabled while saving, and Cancel closes without saving", async () => {
    vi.mocked(api.updateMovie).mockReturnValue(new Promise(() => {}));
    const { user, dialog } = open(inception);

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(api.updateMovie).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(within(dialog).getByRole("button", { name: "Saving…" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled();
  });
});
