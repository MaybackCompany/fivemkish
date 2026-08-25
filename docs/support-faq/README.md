# Support corpus — disabled pending evidence review

This directory is not an approved assistant corpus today. It intentionally
contains no generated answers and must not be ingested by a search or assistant
surface.

`pnpm corpus:export` fails closed while any canonical FAQ answer is empty. When
every FAQ answer has been reviewed and all selected `SupportAnswer` rows are
approved, the exporter validates the complete set before replacing generated
Markdown. `README.md` is retained across exports.

Future activation requires a reviewed pull request that proves every exported
answer is non-empty, accurately sourced, and consistent with the current public
offer and evidence policy. Until then, captured support answers remain internal
and unapproved entries remain excluded.
