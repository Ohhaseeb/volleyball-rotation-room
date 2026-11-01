<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Rule engine lives in `src/engine/` as pure TS (no React); every grade/feedback must come from `checkAlignment` so tests cover UI behavior.
- All tunable numbers (court size, thresholds, colors) live in `src/engine/config.ts`; never hardcode them in components.
- Routing uses TanStack Router file routes (react-router HashRouter is not supported on this stack).
