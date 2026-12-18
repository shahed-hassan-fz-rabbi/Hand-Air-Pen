#define AppName "Likhio Board"
#define AppVersion "0.2.0"

[Setup]
AppId={{F5C8DF2D-3212-4930-8ED8-4F433B995FA0}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=Likhio
UninstallDisplayName={#AppName}
DefaultDirName={localappdata}\Programs\Likhio Board
DefaultGroupName=Likhio Board
OutputDir=..\dist\installer
OutputBaseFilename=LikhioBoard-Setup-{#AppVersion}
PrivilegesRequired=lowest
ArchitecturesInstallIn64BitMode=x64
Compression=lzma2
SolidCompression=yes
WizardStyle=modern

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional shortcuts:"; Flags: unchecked

[Files]
Source: "..\dist\LikhioBoard\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\Likhio Board"; Filename: "{app}\LikhioBoard.exe"; WorkingDir: "{app}"
Name: "{autodesktop}\Likhio Board"; Filename: "{app}\LikhioBoard.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[UninstallDelete]
Type: filesandordirs; Name: "{app}"
