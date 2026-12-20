import sys
from win32com.client import DispatchEx

word = DispatchEx("Word.Application")
try:
    word.Visible = False
    word.DisplayAlerts = 0
    word.AutomationSecurity = 3
    word.Options.UpdateLinksAtOpen = False
    document = word.Documents.Open(sys.argv[1], ConfirmConversions=False, ReadOnly=True, AddToRecentFiles=False)
    try:
        document.ExportAsFixedFormat(sys.argv[2], 17)
    finally:
        document.Close(0)
finally:
    word.Quit(0)
