//go:build windows

package main

import (
	"os/exec"
	"syscall"
)

// Chrome runs native hosts inside a kill-on-close job object and tears it
// down ~2s after the message port closes (Chrome 113+). Children must break
// away from the job or the freshly spawned chrome.exe can be killed before
// it opens the URL.
const createBreakawayFromJob = 0x01000000

func detachFromJob(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: createBreakawayFromJob}
}
