# VerifyScript contracts

This branch adds [VerifyScript](https://github.com/bhouston/verifyscript) contracts to cron-parser. Check them with:

```sh
npm ci --ignore-scripts
npx verifyscript@0.0.22 check -p tsconfig.json
```

The command verifies 52 functions and methods and reports no diagnostics.

The contracts cover:

- the calendar and clock calculations: leap years, the last day, week and business day of a month, the nth weekday, hours that a clock change skips and the search for a clock change (`src/utils/calendar.ts`)
- the values of a field: search, order, duplicates, wildcards and last characters (`src/utils/values.ts`)
- hashed values, ranges and steps, and the random numbers behind them (`src/utils/hash.ts`)
- the syntax: missing fields, aliases, ranges, steps, the nth weekday and the lines of a crontab (`src/utils/syntax.ts`)
- the text of ranges and lists (`src/utils/format.ts`)
- the marks for clock changes in `CronDate`

These helpers were moved out of larger methods, which call them. The behavior is the same. A `@requires` that is narrower than the callers need names a known limit:

- `removeSundayAlias` needs a list that has 0 if it has 7.
- `hasLastCharacter` excludes the month name `JUL`.
