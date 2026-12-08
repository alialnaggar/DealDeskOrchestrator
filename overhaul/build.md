# Building the console

There is no build step. The console is plain HTML, CSS and JavaScript modules in `phase-2-implementation/console/`, served as they are by the Python backend (`run_console.py`); Node is only used to run the tests (`node --test phase-2-implementation/console/tests/*.test.mjs`). Card 12 added no library (see `libraries.md`), so there is nothing to install or compile. If a later card adds one, write its exact build command here and commit the built file under `phase-2-implementation/console/vendor/` with its licence.
