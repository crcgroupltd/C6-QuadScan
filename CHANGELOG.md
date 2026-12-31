# Changelog

## 1.0 Beta 25 (2026-12-30)

### What's New

- Shows vehicle speed and odometer from the CAN bus (data network), checked against each other on a 1.4 km ride
- Shows intake air temperature and fuel use (raw, not confirmed)
- Engine state now shows stopped, starting, running or shutting down
- Battery voltage and engine state are now marked confirmed
- The tilt value is front to back, not side to side. The label is corrected.

## 1.0 Beta 24 (2026-12-27)

First public version.

### What It Does

- Reads and clears trouble codes (DTC) from eight modules
- Shows live data from the engine and the other modules
- Shows live values from the CAN bus (data network), such as fuel level, oil pressure, lights and drive mode
- Tests the shifter, power steering, throttle sensors, and battery and charging
- Checks switch inputs: brake, throttle, gear, drive switch, mode, override, lights, signals and horn
- Shows 22 manufacturer-specific engine values besides the standard ones
- Reads part numbers and hardware and software versions
- Picks the model from the VIN
- Saves, compares and prints reports, and makes a copy that is safe to share
- Trouble codes read as one card per code, with that code's freeze frame, byte breakdown and service action grouped inside it
- Shows approximate fuel level, fuel sender resistance, engine hours and distance to service
- Runs as an installable web app or a single file, and works offline

### Known Limits

- Built around one 2027 C6 Pro Touring. The C6 and C6 Pro are not tested yet.
- Only tested with the vLinker FS USB adapter.
- Most module values were worked out by watching one quad. An asterisk (*) means not confirmed.
- Test limits are this project's own, not CFMOTO's.
- Running the winch can knock out the USB adapter. Live data restarts by itself.
- The override button only works in 4WD-LOCK; it does nothing in 2WD or 4WD by design.
- The arrow and voice buttons go straight to the display, so the tool can only read their fault codes.
- Clearing has been tested on the shifter module. Clearing engine codes has only been tested in demo mode.
- Hand and foot brake share one signal, so the tool can't tell them apart.
- The rear axle motor module (RAMD) is not supported.
