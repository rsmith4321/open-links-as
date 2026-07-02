//go:build !windows

package main

import "os/exec"

func detachFromJob(cmd *exec.Cmd) {}
