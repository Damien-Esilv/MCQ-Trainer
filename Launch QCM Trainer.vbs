Option Explicit

Dim fso, shell, appDir, nodeModulesDir, distIndex, serveScript, cmd
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

appDir = fso.GetParentFolderName(WScript.ScriptFullName)
nodeModulesDir = fso.BuildPath(appDir, "node_modules")
distIndex = fso.BuildPath(appDir, "dist\index.html")
serveScript = fso.BuildPath(appDir, "scripts\serve.mjs")

' Verifier que Node.js est installe
Dim nodeCheck
nodeCheck = shell.Run("cmd /c where node >nul 2>&1", 0, True)
If nodeCheck <> 0 Then
  MsgBox "Node.js LTS est requis pour lancer QCM Trainer." & vbCrLf & "Installez-le depuis https://nodejs.org puis relancez.", vbCritical, "QCM Trainer"
  WScript.Quit 1
End If

' Installation et build automatiques au premier lancement si install.bat n'a pas ete execute
If (Not fso.FolderExists(nodeModulesDir)) Or (Not fso.FileExists(distIndex)) Then
  cmd = "cmd /c cd /d """ & appDir & """ && npm install && npm run build"
  Dim setupCode
  setupCode = shell.Run(cmd, 1, True)
  If setupCode <> 0 Or (Not fso.FileExists(distIndex)) Then
    MsgBox "L'installation initiale a echoue. Verifiez votre installation Node.js.", vbCritical, "QCM Trainer"
    WScript.Quit 1
  End If
End If

' Lancement silencieux du micro-serveur local (aucune fenetre console visible)
cmd = "cmd /c cd /d """ & appDir & """ && node """ & serveScript & """"
shell.Run cmd, 0, False
