"""玉山信用卡「活動登錄」半自動腳本

流程：開啟官網登錄頁 → 自動填身分證/生日 → 你手動輸入驗證碼/OTP →
      腳本自動勾選所有尚未登錄的活動 → 你確認後按送出。

安全設計：
- 個資只從環境變數讀取，不寫進程式、不上傳任何地方。
- 驗證碼/OTP 一律人工輸入，不嘗試繞過。
- 最後送出前會停下來讓你確認。

用法：
  pip install playwright && playwright install chromium
  export ESUN_ID=A123456789
  export ESUN_BIRTH=0750101        # 民國 YYYMMDD，例：0720102
  python esun_register.py
"""
import os
import sys

from playwright.sync_api import sync_playwright

URL = os.getenv(
    "ESUN_REG_URL",
    "https://card.esunbank.com.tw/EsunCreditweb/txnservice/identify?PRJCD=ALLACTIV",
)


def fill_first(page, selectors, value):
    for sel in selectors:
        loc = page.locator(sel)
        if loc.count() and loc.first.is_visible():
            loc.first.fill(value)
            return True
    return False


def main():
    uid, birth = os.getenv("ESUN_ID"), os.getenv("ESUN_BIRTH")
    if not uid or not birth:
        sys.exit("請先設定環境變數 ESUN_ID 與 ESUN_BIRTH")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False, slow_mo=150)
        page = browser.new_page()
        page.goto(URL, wait_until="domcontentloaded")

        # 官網欄位（2026-11 實測）：#iInputCHID 身分證、#iInputDTBR 生日(民國YYYMMDD)
        ok_id = fill_first(page, ["#iInputCHID", "input[placeholder*='A123']"], uid)
        ok_birth = fill_first(page, ["#iInputDTBR", "input[placeholder*='0720102']"], birth)
        print(f"身分證欄位：{'已填' if ok_id else '找不到，請手動填'}；"
              f"生日欄位：{'已填' if ok_birth else '找不到，請手動填'}")
        page.locator("#iInputCaptcha").focus()

        input("👉 請在瀏覽器：①勾選兩個同意條款 ②輸入圖形驗證碼 ③按「送出」（如有 OTP 一併完成）\n   看到活動清單後回到這裡按 Enter…")

        boxes = page.locator("input[type='checkbox']:not(:disabled)")
        checked = 0
        for i in range(boxes.count()):
            b = boxes.nth(i)
            try:
                if b.is_visible() and not b.is_checked():
                    b.check()
                    checked += 1
            except Exception:
                pass
        print(f"已勾選 {checked} 個尚未登錄的活動（已登錄的通常為 disabled，會自動略過）")

        if input("確認送出？(y/N) ").strip().lower() == "y":
            for sel in ["button:has-text('登錄')", "button:has-text('送出')",
                        "a:has-text('確認登錄')", "input[type='submit']"]:
                btn = page.locator(sel)
                if btn.count() and btn.first.is_visible():
                    btn.first.click()
                    print("已送出，請在瀏覽器確認結果。")
                    break
            else:
                print("找不到送出按鈕，請手動點擊。")
        input("按 Enter 關閉瀏覽器…")
        browser.close()


if __name__ == "__main__":
    main()
