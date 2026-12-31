package com.sueo42.app;

import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

/** 수어42 안드로이드 앱의 시작점. 화면은 assets/public(../sueo42 에서 복사한 것)이고, 여기서는 폰 쪽 일만 붙인다. */
public class MainActivity extends BridgeActivity {

    /** 폭이 이만큼(dp) 안 되면 폰으로 보고 세로로만 쓴다. 태블릿·펼친 폴더블은 돌려 쓸 수 있다. */
    private static final int WIDE_DP = 600;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppTools.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        holdUpright(getResources().getConfiguration());
    }

    @Override
    public void onConfigurationChanged(Configuration now) {
        super.onConfigurationChanged(now);
        holdUpright(now);
    }

    private void holdUpright(Configuration now) {
        int want = now.smallestScreenWidthDp < WIDE_DP
            ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
        if (getRequestedOrientation() != want) setRequestedOrientation(want);
    }
}
