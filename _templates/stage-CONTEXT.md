# {NN}_{stage-name} - {the job in five words}

One job: {the single thing this stage does}.

## Inputs
- Working (this run): `../{prev-stage-folder}/output/{file}`
- Reference (every run): `../../_shared/{rules-file}.md`
- Reference (every run): `references/{stage-specific-guide}.md`

Do NOT load: {anything an eager agent would wrongly pull in}.

## Process
1. If an input is missing or empty, stop and say which.
2. {Transform, following the reference constraints. A step that is code names its command, run from the workspace root.}
3. {Hard limits worth restating.}

## Outputs
- `{artifact}.md` -> `output/`

## Check
{Who or what checks, as one concrete act. A check that isn't a person writes `check.md` beside the output, first line `pass` or `fail: <why>`.}
