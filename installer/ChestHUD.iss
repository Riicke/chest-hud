; Instalador do Chest HUD (Inno Setup 6).
; Não compile direto: rode installer\make.ps1, que monta build\app (Python embutido + parser) e chama o ISCC.

#define AppName "Chest HUD"
#define RepoUrl "https://github.com/Riicke/chest-hud"
#ifndef AppVer
  #define AppVer "1.0.0"
#endif

[Setup]
AppId={{8C1F4E6B-6E2A-4C1B-9A57-3F2D7C9B1A11}
AppName={#AppName}
AppVersion={#AppVer}
AppVerName={#AppName} {#AppVer}
AppPublisher=@hen.riicke
AppPublisherURL={#RepoUrl}
AppSupportURL={#RepoUrl}/issues
WizardSizePercent=125
; instala na pasta do usuário: não pede administrador e o app pode gravar o cache do Python
DefaultDirName={localappdata}\Programs\Chest HUD
PrivilegesRequired=lowest
DisableProgramGroupPage=yes
OutputDir=..\build\installer
OutputBaseFilename=ChestHUD_Setup_{#AppVer}
SetupIconFile=..\launcher\ChestHUD.ico
WizardSmallImageFile=..\launcher\icon256.png
UninstallDisplayIcon={app}\Chest HUD.exe
UninstallDisplayName={#AppName}
Compression=lzma2/ultra64
SolidCompression=yes
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
WizardStyle=modern
ShowLanguageDialog=no

[Languages]
Name: "ptbr"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "desktopicon"; Description: "Criar ícone na Área de Trabalho"

[Files]
Source: "..\build\app\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
; imagem da página "isso não é vírus" (só usada durante a instalação)
Source: "art\smartscreen.bmp"; Flags: dontcopy

[Icons]
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\Chest HUD.exe"; WorkingDir: "{app}"; Tasks: desktopicon
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\Chest HUD.exe"; WorkingDir: "{app}"

[Run]
Filename: "{app}\Chest HUD.exe"; Description: "Abrir o Chest HUD"; Flags: postinstall nowait skipifsilent
; atualização automática (o app roda este instalador com /VERYSILENT /UPDATE=1): reabre o servidor sem abrir outra janela
Filename: "{app}\Chest HUD.exe"; Parameters: "--no-window"; Flags: nowait; Check: IsAutoUpdate

[UninstallRun]
; fecha o servidor (pythonw) e o parser que estejam rodando de dentro da pasta instalada
Filename: "powershell.exe"; Parameters: "-NoProfile -Command ""Get-CimInstance Win32_Process | Where-Object {{ $_.ExecutablePath -like '{app}\*' } | ForEach-Object {{ Stop-Process -Id $_.ProcessId -Force }"""; Flags: runhidden; RunOnceId: "StopChestHud"

[UninstallDelete]
; cache do Python gerado em uso (o histórico fica em %APPDATA%\chest-hud e é mantido)
Type: filesandordirs; Name: "{app}"

[Code]
// instalado pela atualização automática do próprio app?
function IsAutoUpdate: Boolean;
begin
  Result := ExpandConstant('{param:UPDATE|0}') = '1';
end;

// Página logo no começo explicando o aviso azul do Windows (SmartScreen),
// pra ninguém achar que é vírus.
procedure OpenRepo(Sender: TObject);
var
  Code: Integer;
begin
  ShellExec('open', '{#RepoUrl}', '', '', SW_SHOWNORMAL, ewNoWait, Code);
end;

procedure InitializeWizard;
var
  Page: TWizardPage;
  Img: TBitmapImage;
  Txt, Lnk: TNewStaticText;
begin
  Page := CreateCustomPage(wpWelcome, 'Fique tranquilo: isso não é vírus',
    'Por que o Windows mostrou um aviso azul antes de abrir este instalador.');

  ExtractTemporaryFile('smartscreen.bmp');
  Img := TBitmapImage.Create(Page);
  Img.Parent := Page.Surface;
  Img.Bitmap.LoadFromFile(ExpandConstant('{tmp}\smartscreen.bmp'));
  Img.Stretch := True;
  Img.Left := 0;
  Img.Top := 0;
  Img.Width := Page.SurfaceWidth;
  Img.Height := Page.SurfaceWidth * 380 div 940;

  Txt := TNewStaticText.Create(Page);
  Txt.Parent := Page.Surface;
  Txt.AutoSize := False;
  Txt.WordWrap := True;
  Txt.Left := 0;
  Txt.Top := Img.Top + Img.Height + ScaleY(10);
  Txt.Width := Page.SurfaceWidth;
  Txt.Height := ScaleY(64);
  Txt.Caption :=
    'O Windows mostra esse aviso para todo programa novo que não tem certificado digital pago ' +
    '("Editor desconhecido"). O Chest HUD é gratuito e de código aberto: ele só lê os replays do ' +
    'Fortnite no seu PC, não mexe nos arquivos do jogo, não pede login e não envia seus dados. ' +
    'Se algum antivírus reclamar, é pelo mesmo motivo.';

  Lnk := TNewStaticText.Create(Page);
  Lnk.Parent := Page.Surface;
  Lnk.Left := 0;
  Lnk.Top := Txt.Top + Txt.Height + ScaleY(4);
  Lnk.Caption := 'Confira o código-fonte: github.com/Riicke/chest-hud';
  Lnk.Font.Color := clBlue;
  Lnk.Font.Style := [fsUnderline];
  Lnk.Cursor := crHand;
  Lnk.OnClick := @OpenRepo;
end;

// Antes de copiar os arquivos (atualização), fecha o Chest HUD que estiver aberto,
// senão o Windows trava os arquivos em uso.
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ResultCode: Integer;
begin
  Exec('powershell.exe',
    '-NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like ''' +
    ExpandConstant('{app}') + '\*'' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"',
    '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Sleep(800);
  Result := '';
end;
