; CEMS installer customizations
;
; Some Windows profiles grant AppContainer package SIDs access to
; %LOCALAPPDATA%\Programs but not to ALL APPLICATION PACKAGES. Electron's
; sandbox then refuses to read the installation directory. Granting read and
; execute access to ALL APPLICATION PACKAGES keeps the renderer sandbox intact
; while allowing the installed app to start on those profiles.
!macro customInstall
  DetailPrint "Configuring CEMS application permissions..."
  nsExec::ExecToLog `icacls "$INSTDIR" /grant *S-1-15-2-1:(OI)(CI)(RX) /T /C`
!macroend
