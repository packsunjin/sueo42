package com.sueo42.app;

import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.lifecycle.Lifecycle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

/** 수어42 안드로이드 앱의 시작점. 화면은 assets/public(../sueo42 에서 복사한 것)이고, 여기서는 폰 쪽 일만 붙인다. */
public class MainActivity extends BridgeActivity {

    /** 폭이 이만큼(dp) 안 되면 폰으로 보고 세로로만 쓴다. 태블릿·펼친 폴더블은 돌려 쓸 수 있다. */
    private static final int WIDE_DP = 600;

    /** 화면을 새로 연 뒤 이 시간 안에 또 꺼지면 메모리 탓이 아니라 고장으로 본다. */
    private static final long CALM_MS = 20_000;

    private static long reopenedAt = -CALM_MS;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppTools.class);
        bridgeBuilder.addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                return reopen();
            }
        });
        super.onCreate(savedInstanceState);
        // 폰이 어두운 화면이어도 앱 바탕은 밝으니 시계와 아래 막대는 늘 진한 글자
        EdgeToEdge.enable(
            this,
            SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
            SystemBarStyle.light(Color.argb(0xE6, 0xFF, 0xFF, 0xFF), Color.argb(0x80, 0x1B, 0x1B, 0x1B))
        );
        holdUpright(getResources().getConfiguration());
    }

    @Override
    public void onConfigurationChanged(Configuration now) {
        super.onConfigurationChanged(now);
        holdUpright(now);
    }

    /**
     * 화면을 그리는 프로세스가 꺼졌을 때(대개 폰 메모리가 모자랄 때). 그냥 두면 앱까지 꺼지므로, 보고 있던 중이면 처음 화면으로 다시 연다.
     * 기록은 폰에 저장돼 있어 그대로다. 앱이 뒤에 있을 때는 폰이 하는 대로 둔다(다시 누르면 새로 열림).
     */
    private boolean reopen() {
        long now = SystemClock.elapsedRealtime();
        boolean seen = getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.STARTED);
        if (!seen || now - reopenedAt < CALM_MS) return false;
        reopenedAt = now;
        recreate();
        return true;
    }

    private void holdUpright(Configuration now) {
        int want = now.smallestScreenWidthDp < WIDE_DP
            ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
        if (getRequestedOrientation() != want) setRequestedOrientation(want);
    }
}
