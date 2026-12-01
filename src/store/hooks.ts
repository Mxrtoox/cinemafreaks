import { useDispatch, useSelector } from "react-redux";
import type { User } from "../api";
import type { AppDispatch, RootState } from "./store";

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

/** The logged-in user, or null. */
export function useUser(): User | null {
  return useAppSelector((state) => state.auth.session?.user ?? null);
}

export function useIsAdmin(): boolean {
  return useAppSelector((state) => state.auth.session?.user.isAdmin === true);
}
