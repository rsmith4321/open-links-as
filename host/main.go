// open-links-as-host: native messaging companion for the "Open Links As…"
// Chrome extension. Receives messages from the extension and opens URLs in a
// different Chrome profile, something extensions cannot do on their own.
//
// Protocol (Chrome native messaging, 4-byte little-endian length + JSON):
//   {"cmd":"ping"}                          -> {"ok":true,"version":"..."}
//   {"cmd":"profiles"}                      -> {"ok":true,"profiles":[{dir,name,email},...]}
//   {"cmd":"open","url":u,"profile":dir}    -> {"ok":true}
package main

import (
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
)

const version = "1.2.0"

type request struct {
	Cmd     string `json:"cmd"`
	URL     string `json:"url,omitempty"`
	Profile string `json:"profile,omitempty"`
}

type profileInfo struct {
	Dir   string `json:"dir"`
	Name  string `json:"name"`
	Email string `json:"email"`
}

type response struct {
	OK       bool          `json:"ok"`
	Version  string        `json:"version,omitempty"`
	Profiles []profileInfo `json:"profiles,omitempty"`
	Error    string        `json:"error,omitempty"`
}

func main() {
	for {
		req, err := readMessage(os.Stdin)
		if err != nil {
			return // EOF: Chrome closed the pipe
		}
		writeMessage(os.Stdout, handle(req))
	}
}

func handle(req request) response {
	switch req.Cmd {
	case "ping":
		return response{OK: true, Version: version}
	case "profiles":
		profiles, err := listProfiles()
		if err != nil {
			return response{OK: false, Error: err.Error()}
		}
		return response{OK: true, Profiles: profiles}
	case "open":
		if err := openInProfile(req.URL, req.Profile); err != nil {
			return response{OK: false, Error: err.Error()}
		}
		return response{OK: true}
	default:
		return response{OK: false, Error: "unknown command"}
	}
}

func readMessage(r io.Reader) (request, error) {
	var length uint32
	if err := binary.Read(r, binary.LittleEndian, &length); err != nil {
		return request{}, err
	}
	if length > 1<<20 {
		return request{}, errors.New("message too large")
	}
	buf := make([]byte, length)
	if _, err := io.ReadFull(r, buf); err != nil {
		return request{}, err
	}
	var req request
	if err := json.Unmarshal(buf, &req); err != nil {
		return request{}, err
	}
	return req, nil
}

func writeMessage(w io.Writer, resp response) {
	data, _ := json.Marshal(resp)
	binary.Write(w, binary.LittleEndian, uint32(len(data)))
	w.Write(data)
}

// --- profile discovery ---

func localStatePath() (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	switch runtime.GOOS {
	case "darwin":
		return filepath.Join(home, "Library", "Application Support", "Google", "Chrome", "Local State"), nil
	case "windows":
		localAppData := os.Getenv("LOCALAPPDATA")
		if localAppData == "" {
			localAppData = filepath.Join(home, "AppData", "Local")
		}
		return filepath.Join(localAppData, "Google", "Chrome", "User Data", "Local State"), nil
	default:
		return filepath.Join(home, ".config", "google-chrome", "Local State"), nil
	}
}

func listProfiles() ([]profileInfo, error) {
	path, err := localStatePath()
	if err != nil {
		return nil, err
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, errors.New("could not read Chrome's profile list")
	}
	var state struct {
		Profile struct {
			InfoCache map[string]struct {
				Name     string `json:"name"`
				UserName string `json:"user_name"`
				GaiaName string `json:"gaia_name"`
			} `json:"info_cache"`
		} `json:"profile"`
	}
	if err := json.Unmarshal(data, &state); err != nil {
		return nil, err
	}
	var profiles []profileInfo
	for dir, info := range state.Profile.InfoCache {
		name := info.Name
		if name == "" {
			name = info.GaiaName
		}
		profiles = append(profiles, profileInfo{Dir: dir, Name: name, Email: info.UserName})
	}
	sort.Slice(profiles, func(i, j int) bool { return profiles[i].Dir < profiles[j].Dir })
	return profiles, nil
}

// --- opening URLs ---

func openInProfile(url, profile string) error {
	if !strings.HasPrefix(url, "http://") && !strings.HasPrefix(url, "https://") {
		return errors.New("only http(s) links can be reopened")
	}
	if profile == "" || profile == "." || profile == ".." ||
		strings.ContainsAny(profile, "\\/") || strings.HasPrefix(profile, "-") {
		return errors.New("invalid profile directory")
	}
	profileArg := "--profile-directory=" + profile
	switch runtime.GOOS {
	case "darwin":
		return exec.Command("open", "-na", "Google Chrome", "--args", profileArg, url).Run()
	case "windows":
		chrome, err := findChromeWindows()
		if err != nil {
			return err
		}
		cmd := exec.Command(chrome, profileArg, url)
		detachFromJob(cmd)
		if err := cmd.Start(); err != nil {
			// Breakaway can be denied in policy-managed jobs; degrade gracefully.
			return exec.Command(chrome, profileArg, url).Start()
		}
		return nil
	default:
		return exec.Command("google-chrome", profileArg, url).Start()
	}
}

func findChromeWindows() (string, error) {
	candidates := []string{
		filepath.Join(os.Getenv("ProgramFiles"), "Google", "Chrome", "Application", "chrome.exe"),
		filepath.Join(os.Getenv("ProgramFiles(x86)"), "Google", "Chrome", "Application", "chrome.exe"),
		filepath.Join(os.Getenv("LOCALAPPDATA"), "Google", "Chrome", "Application", "chrome.exe"),
	}
	for _, c := range candidates {
		if info, err := os.Stat(c); err == nil && !info.IsDir() {
			return c, nil
		}
	}
	return "", errors.New("could not find chrome.exe")
}
