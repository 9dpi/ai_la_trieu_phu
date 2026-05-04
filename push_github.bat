@echo off
echo ====================================
echo   Push code len GitHub
echo ====================================

cd /d "d:\Automator_Prj\ai_la_trieu_phu"

REM Kiem tra xem da co git repo chua
if not exist ".git" (
    echo Khoi tao Git repository...
    git init
    git remote add origin https://github.com/9dpi/ai_la_trieu_phu.git
    echo Da ket noi voi remote: https://github.com/9dpi/ai_la_trieu_phu.git
)

git add .

set /p commitMsg=Nhap noi dung commit (Enter de dung mac dinh): 

if "%commitMsg%"=="" (
    git commit -m "Phase 1 and 2: UI, game logic, mock questions"
) else (
    git commit -m "%commitMsg%"
)

echo.
echo Dang push len GitHub...
git push -u origin master

echo.
echo ====================================
echo   Hoan tat! Nhan phim bat ky de thoat.
echo ====================================
pause
