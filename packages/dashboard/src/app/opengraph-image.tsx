import { ImageResponse } from 'next/og'

export const alt = 'feedbacks.dev - Agent-native feedback engine & Remote MCP'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          alignItems: 'center',
          background: '#F7F6F2',
          color: '#171923',
          display: 'flex',
          height: '100%',
          justifyContent: 'center',
          padding: '44px',
          width: '100%',
        }}
      >
        <div
          style={{
            background: '#FCFCFA',
            border: '2px solid #171923',
            boxShadow: '10px 10px 0px #171923',
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          {/* Studio Header Strip */}
          <div
            style={{
              alignItems: 'center',
              background: '#171923',
              color: '#F386A1',
              display: 'flex',
              fontSize: 18,
              fontWeight: 700,
              justifyContent: 'space-between',
              letterSpacing: 1.5,
              padding: '15px 32px',
              width: '100%',
            }}
          >
            <span>FEEDBACKS.DEV // AGENT-NATIVE FEEDBACK ENGINE</span>
            <span style={{ color: '#FAF9F5' }}>36 MCP TOOLS · &lt;20KB GZIP</span>
          </div>

          {/* Main Body */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              justifyContent: 'space-between',
              padding: '38px 48px 34px',
            }}
          >
            {/* Brand Mark */}
            <div style={{ alignItems: 'center', display: 'flex', fontSize: 32, fontWeight: 700, letterSpacing: -1 }}>
              <div
                style={{
                  alignItems: 'center',
                  background: '#171923',
                  border: '2px solid #F386A1',
                  borderRadius: '9999px',
                  display: 'flex',
                  gap: 4,
                  height: 44,
                  justifyContent: 'center',
                  marginRight: 14,
                  padding: '0 8px',
                  width: 44,
                }}
              >
                <div style={{ background: '#F386A1', borderRadius: 99, height: 6, width: 14 }} />
                <div style={{ background: '#F386A1', borderRadius: 99, height: 6, width: 5 }} />
                <div style={{ background: '#F386A1', borderRadius: 99, height: 6, width: 5 }} />
              </div>
              <span style={{ color: '#D94D73' }}>feedbacks</span>
              <span style={{ color: '#171923' }}>.dev</span>
            </div>

            {/* Headline */}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: 62, fontWeight: 700, letterSpacing: -2.8, lineHeight: 1.02 }}>
                Find what users need.
              </div>
              <div style={{ display: 'flex', fontSize: 62, fontWeight: 700, letterSpacing: -2.8, lineHeight: 1.02, marginTop: 4 }}>
                Ship from live signals.
              </div>
              <div style={{ color: '#585D6E', display: 'flex', fontSize: 23, lineHeight: 1.38, marginTop: 18 }}>
                Flight-Recorder widget, MRR-ranked signals, museum-art public boards, and Hosted Remote MCP.
              </div>

              {/* 3 Compact Proof Chips */}
              <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                <div
                  style={{
                    background: '#F2F1EC',
                    border: '1.5px solid #D5D4CB',
                    color: '#171923',
                    display: 'flex',
                    fontSize: 16,
                    fontWeight: 700,
                    padding: '8px 14px',
                  }}
                >
                  &lt;20KB Flight-Recorder
                </div>
                <div
                  style={{
                    background: '#F2F1EC',
                    border: '1.5px solid #D5D4CB',
                    color: '#171923',
                    display: 'flex',
                    fontSize: 16,
                    fontWeight: 700,
                    padding: '8px 14px',
                  }}
                >
                  30 Museum Board Covers
                </div>
                <div
                  style={{
                    background: '#E5ECFA',
                    border: '1.5px solid #346BCB',
                    color: '#2555A8',
                    display: 'flex',
                    fontSize: 16,
                    fontWeight: 700,
                    padding: '8px 14px',
                  }}
                >
                  36 Remote MCP Tools
                </div>
              </div>
            </div>

            {/* Footer Strip */}
            <div
              style={{
                alignItems: 'center',
                borderTop: '1.5px solid #E2E1D9',
                display: 'flex',
                fontSize: 20,
                justifyContent: 'space-between',
                paddingTop: 18,
              }}
            >
              <span style={{ color: '#171923', fontWeight: 700 }}>$0 Free Forever · $19/mo Pro Flat</span>
              <span
                style={{
                  background: '#346BCB',
                  border: '1.5px solid #171923',
                  color: '#FAF9F5',
                  fontSize: 18,
                  fontWeight: 700,
                  padding: '8px 18px',
                }}
              >
                Unlimited Tracked Users
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  )
}
