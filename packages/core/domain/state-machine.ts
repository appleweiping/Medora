export type TransitionMap<State extends string> = Record<State, readonly State[]>;

export function canTransition<State extends string>(
  transitions: TransitionMap<State>,
  from: State,
  to: State
): boolean {
  return transitions[from]?.includes(to) ?? false;
}

export function assertTransition<State extends string>(
  transitions: TransitionMap<State>,
  from: State,
  to: State
): void {
  if (!canTransition(transitions, from, to)) {
    throw new Error(`Invalid state transition: ${from} -> ${to}`);
  }
}
