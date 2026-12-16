#!/usr/bin/env python3
from __future__ import annotations

import os
import shutil
import signal
import subprocess
import sys
import time
from pathlib import Path


def run_checked(cmd: list[str], cwd: Path | None = None) -> None:
    result = subprocess.run(cmd, cwd=cwd)
    if result.returncode != 0:
        raise RuntimeError(f"Command failed with exit code {result.returncode}: {' '.join(cmd)}")


def get_venv_python(venv_dir: Path) -> Path:
    if os.name == "nt":
        return venv_dir / "Scripts" / "python.exe"
    return venv_dir / "bin" / "python"


def find_existing_python(project_root: Path) -> Path | None:
    candidates: list[Path] = []
    virtual_env = os.environ.get("VIRTUAL_ENV", "").strip()
    if virtual_env:
        candidates.append(get_venv_python(Path(virtual_env)))
    candidates.append(get_venv_python(project_root / ".venv"))
    candidates.append(get_venv_python(project_root / "venv"))

    for candidate in candidates:
        if candidate.is_file():
            return candidate
    return None


def terminate_process_tree(proc: subprocess.Popen) -> None:
    if proc.poll() is not None:
        return
    try:
        if os.name == "nt":
            proc.send_signal(signal.CTRL_BREAK_EVENT)
            proc.terminate()
        else:
            os.killpg(os.getpgid(proc.pid), signal.SIGTERM)
    except ProcessLookupError:
        return

    try:
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        if os.name == "nt":
            proc.kill()
        else:
            try:
                os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
            except ProcessLookupError:
                pass


def main() -> None:
    project_root = Path(__file__).resolve().parent
    client_root = project_root / "client"
    manage_py = project_root / "manage.py"
    requirements = project_root / "requirements.txt"
    vite_bin = client_root / "node_modules" / ".bin" / ("vite.cmd" if os.name == "nt" else "vite")

    python_exe = find_existing_python(project_root)

    if not python_exe:
        venv_path = project_root / ".venv"
        print("Creating Python environment in .venv...")
        run_checked([sys.executable, "-m", "venv", str(venv_path)])

        python_exe = get_venv_python(venv_path)
        if not python_exe.is_file():
            raise RuntimeError(f"Python environment creation completed but '{python_exe}' was not found.")

        print("Installing Python requirements...")
        run_checked([str(python_exe), "-m", "pip", "install", "-r", str(requirements)])

    npm_exe = shutil.which("npm")
    if not npm_exe:
        raise RuntimeError("npm was not found. Install Node.js and ensure npm is on PATH.")

    if not vite_bin.is_file():
        print("Installing React dependencies...")
        run_checked([npm_exe, "install"], cwd=client_root)

        if not vite_bin.is_file():
            raise RuntimeError(f"npm install completed but the Vite executable '{vite_bin}' was not found.")

    print("Applying Django migrations...")
    run_checked([str(python_exe), str(manage_py), "migrate"])

    django_cmd = [str(python_exe), str(manage_py), "runserver", "127.0.0.1:8000"]
    react_cmd = [npm_exe, "run", "dev", "--", "--host", "localhost", "--strictPort"]

    django_env = os.environ.copy()
    django_env["PYTHONUNBUFFERED"] = "1"

    popen_kwargs: dict = {}
    if os.name == "nt":
        popen_kwargs["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP
    else:
        popen_kwargs["start_new_session"] = True

    processes: list[subprocess.Popen] = []
    try:
        processes.append(subprocess.Popen(django_cmd, cwd=project_root, env=django_env, **popen_kwargs))
        processes.append(subprocess.Popen(react_cmd, cwd=client_root, **popen_kwargs))

        print("Started Django at http://127.0.0.1:8000 and Vite at http://localhost:5173.")
        print("Press Ctrl+C to stop both servers.")

        while True:
            for proc in processes:
                if proc.poll() is not None:
                    raise RuntimeError(f"A server exited unexpectedly with code {proc.returncode}.")
            time.sleep(0.5)

    except KeyboardInterrupt:
        print("\nStopping servers...")
    finally:
        for proc in processes:
            terminate_process_tree(proc)


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(1)
