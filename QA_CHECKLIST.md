# PaperPilot Manual QA Checklist

- [ ] Invalid Gemini key rejected with clear error message
- [ ] Revoked Google Drive access (`invalid_grant`) marks Drive disconnected and prompts reconnect
- [ ] Gemini quota exceeded surfaces clear error + retry
- [ ] arXiv API down surfaces error in run timeline
- [ ] Zero papers today / fewer papers than N handled gracefully with honest note
- [ ] Very long abstract truncated cleanly without breaking layout
- [ ] Non-English paper title renders cleanly
- [ ] Duplicate "Run now" click / scheduled run idempotency verified
- [ ] Slow network / offline banner / loading skeletons visible
- [ ] Dark / Light / System theme toggle persists across reload
- [ ] Keyboard-only navigation & Cmd/Ctrl+K command palette
