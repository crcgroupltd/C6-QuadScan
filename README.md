# C6-QuadScan

A diagnostic scan tool for the CFMOTO CFORCE C6, C6 Pro and C6 Pro Touring. It runs in a web browser on Mac, Windows and Linux, on x64 or ARM. You can install it as a web app or download it as one HTML file. Both work offline.

This is a beta. It was built around one 2027 C6 Pro Touring, and the system scan, shift test, switch test and reports have been run on it. The C6 and C6 Pro have not been tested yet.

![System Scan with a Map of the Quad and Its Modules](images/system-scan.png)

<details>
<summary>More Screenshots</summary>

![Shift Test](images/shift-test.png)
![Switch Input Test](images/switch-inputs.png)
![Live Data from the Shifter](images/live-data.png)

</details>

Screenshots are from demo mode.

## What It Does

- Reads trouble codes (DTC) from eight modules, with descriptions, status, freeze frame and snapshot data
- Clears trouble codes, after you unlock it. It saves a report first, then reads the codes again to check they are gone.
- Shows live data from the engine and the other modules
- Shows live values from the CAN bus (data network), such as fuel level, oil pressure, lights and drive mode
- Tests the shifter, power steering, throttle sensors, and battery and charging
- Checks switch inputs: brake, throttle, gear, drive switch, mode, override, lights, signals and horn
- Reads part numbers and hardware and software versions
- Compares two reports
- Picks the right model from the VIN

| Module | Common Name |
|---|---|
| ECM | Engine Computer |
| GSM | Shifter |
| EPS | Power Steering |
| BCM | Body Control |
| MMI | Display |
| PEPS | Keyless Start |
| FAMD | 4WD / Diff Lock Motor |
| IMU | Tilt Sensor |

The rear axle motor module (RAMD) is not supported.

## What You Need

- A computer with Chrome, Edge or Opera. Only Chrome has been tested with an adapter. Desktop Firefox 151 or later and Chrome 148 or later on Android can use USB adapters too, but they have not been tested. Safari can't use the adapter.
- A USB adapter with an ELM327 or STN11xx chip. The adapter tested is the vLinker FS USB.
- The adapter's driver, if your computer doesn't already have it. The vLinker FS uses the [FTDI VCP driver](https://ftdichip.com/drivers/vcp-drivers/).
- On Linux, permission to use serial ports. On Ubuntu and Debian, run `sudo usermod -aG dialout $USER`, then log out and back in.

## Get It

- **Web App:** open [crcgroupltd.github.io/C6-QuadScan](https://crcgroupltd.github.io/C6-QuadScan/) in Chrome or Edge and press "Install App". It gets its own icon and window, works offline after the first visit, and picks up new versions the next time you open it online.
- **Single File:** download `C6-QuadScan.html` from [Releases](https://github.com/crcgroupltd/C6-QuadScan/releases) and open it in your browser. It never updates itself.

Both are the same tool.

## How to Use It

1. Open C6-QuadScan.
2. Pull up the cover in the middle of the front rack. The diagnostic port is underneath.
3. Plug the adapter into the port and into the computer.
4. Turn the key on and leave the engine off.
5. Press Connect and pick the adapter.

To look around without a quad, press Demo Mode.

## Safety

- Work on level ground with the wheels blocked. The quad can roll in every gear except Park.
- Run the engine outdoors only. Exhaust can kill in a garage, even with the door open.
- Keep clear of the front wheels during the power steering test.
- Don't ride with a laptop or adapter connected.
- Keep the winch off while the tool is connected. It can knock out the adapter.

## What It Sends to the Quad

It reads data, and it can clear trouble codes when you unlock that. Commands that move parts, change settings, program modules, open a deeper diagnostic session or deal with keys are blocked in the code.

## How Accurate It Is

The meanings of most module values were worked out by watching one quad. Anything marked with an asterisk (*) is not confirmed. Test limits are this project's own, not CFMOTO's. Check the service manual before replacing parts.

If a module has never answered, the tool shows "Not fitted / no comm", because it can't tell a missing module from a dead one.

## Privacy

Your scan data is never uploaded. Reports are saved to your computer. The web app contacts its own web page to load and check for updates. The single file makes no connections.

The normal session file and printed report contain your VIN and module serial numbers. Use "Save to Share" on the Reports page before you post one. It keeps only the first 8 VIN characters, which show the model, and removes serial numbers and the adapter log.

## Helping Out

Reports from a C6 or C6 Pro are the most useful thing you can send. On the Reports page, run "Full Scan and Save", then press "Save to Share" and attach that file to a [Scan Report](https://github.com/crcgroupltd/C6-QuadScan/issues/new/choose).

## Publishing the Web App

The `docs` folder is the whole web app, ready for GitHub Pages. In the repository settings, open Pages, choose "Deploy from a branch", and pick the main branch and the `/docs` folder. `docs/index.html` is the same file as `C6-QuadScan.html`, so replace both when you release a new version.

## Changing the Code

Edit the files in `source`, never the finished HTML, because the next build overwrites it. `source/README.md` has the steps.

## License

GNU General Public License, version 3 or later. See `LICENSE`. You can use, share and change this tool, and sell copies. If you pass on a changed version, you have to share its source code under the same license.

Copyright (C) 2026 CRC Group Ltd.

## Disclaimer

This is an independent project. It is not made, approved or supported by CFMOTO. CFMOTO and CFORCE are trademarks of their owner. It comes with no warranty. Use it at your own risk.
