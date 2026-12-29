; Fee Stiky Note - tek tıkla kurulum (kullanıcı bazlı, yönetici izni gerektirmez)
; Eski "Sticky Notes" sürümü varsa kapatılır ve kaldırılır. Notlar ve ayarlar (%APPDATA%\Sticky Notes) silinmez.
Unicode true
Name "Fee Stiky Note"
OutFile "dist\FeeStikyNote-Setup-1.0.0.exe"
InstallDir "$LOCALAPPDATA\Programs\Fee Stiky Note"
RequestExecutionLevel user
SetCompressor /SOLID lzma
ShowInstDetails show
Caption "Fee Stiky Note Kurulumu"

!define APPEXE "Fee Stiky Note.exe"
!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\FeeStikyNote"
!define OLD_UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\StickyNotes"
!define OLD_DIR "$LOCALAPPDATA\Programs\Sticky Notes"
!define RUN_KEY "Software\Microsoft\Windows\CurrentVersion\Run"

Section "Install"
  ; 1) Eski sürüm çalışıyorsa kapat (aynı veri dosyasını kullandığı için önce kapatılmalı)
  nsExec::ExecToLog 'taskkill /IM "Sticky Notes.exe" /T'
  Sleep 2000
  nsExec::ExecToLog 'taskkill /F /IM "Sticky Notes.exe" /T'

  ; 2) Eski sürümü sessizce kaldır (kayıtlı kaldırıcı varsa)
  IfFileExists "${OLD_DIR}\Uninstall.exe" 0 +3
    ExecWait '"${OLD_DIR}\Uninstall.exe" /S _?=${OLD_DIR}'
    Sleep 1000
  RMDir /r "${OLD_DIR}"

  ; 3) Eski kısayolları, açılış kaydını ve kaldırma kaydını temizle
  Delete "$DESKTOP\Sticky Notes.lnk"
  Delete "$SMPROGRAMS\Sticky Notes\Sticky Notes.lnk"
  RMDir "$SMPROGRAMS\Sticky Notes"
  DeleteRegValue HKCU "${RUN_KEY}" "Sticky Notes"
  DeleteRegKey HKCU "${OLD_UNINST_KEY}"

  ; 4) Yeni sürümü kur
  SetOutPath "$INSTDIR"
  File /r "dist\win-unpacked\*.*"

  CreateDirectory "$SMPROGRAMS\Fee Stiky Note"
  CreateShortCut "$SMPROGRAMS\Fee Stiky Note\Fee Stiky Note.lnk" "$INSTDIR\${APPEXE}"
  CreateShortCut "$DESKTOP\Fee Stiky Note.lnk" "$INSTDIR\${APPEXE}"

  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayName" "Fee Stiky Note"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayVersion" "1.0.0"
  WriteRegStr HKCU "${UNINST_KEY}" "Publisher" "Fee Stiky Note"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayIcon" "$INSTDIR\${APPEXE}"
  WriteRegStr HKCU "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "UninstallString" "$\"$INSTDIR\Uninstall.exe$\""
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\Fee Stiky Note.lnk"
  Delete "$SMPROGRAMS\Fee Stiky Note\Fee Stiky Note.lnk"
  RMDir "$SMPROGRAMS\Fee Stiky Note"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNINST_KEY}"
SectionEnd
