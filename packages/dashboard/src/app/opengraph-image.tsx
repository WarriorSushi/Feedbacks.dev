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
          background: '#F386A1',
          color: '#1E1E1E',
          display: 'flex',
          height: '100%',
          justifyContent: 'center',
          padding: '56px',
          width: '100%',
        }}
      >
        <div
          style={{
            background: '#FAF9F5',
            border: '3px solid #1E1E1E',
            boxShadow: '12px 12px 0px #1E1E1E',
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          {/* Retro-OS Titlebar */}
          <div
            style={{
              alignItems: 'center',
              background: '#1E1E1E',
              color: '#F386A1',
              display: 'flex',
              fontSize: 20,
              fontWeight: 700,
              justifyContent: 'space-between',
              letterSpacing: 2,
              padding: '16px 32px',
              width: '100%',
            }}
          >
            <span>FEEDBACKS.DEV // REMOTE MCP &amp; FLIGHT-RECORDER</span>
            <span style={{ color: '#FAF9F5' }}>28 MCP TOOLS · &lt;20KB GZIP</span>
          </div>

          {/* Main Body */}
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between', padding: '44px 52px' }}>
            {/* Recreated Black & Flamingo Pink Brand Mark */}
            <div style={{ alignItems: 'center', display: 'flex', fontSize: 34, fontWeight: 700, letterSpacing: -1 }}>
              <div
                style={{
                  alignItems: 'center',
                  background: '#1E1E1E',
                  border: '3px solid #F386A1',
                  borderRadius: '9999px',
                  display: 'flex',
                  gap: 4,
                  height: 48,
                  justifyContent: 'center',
                  marginRight: 16,
                  padding: '0 8px',
                  width: 48,
                }}
              >
                <div style={{ background: '#F386A1', borderRadius: 99, height: 6, width: 16 }} />
                <div style={{ background: '#F386A1', borderRadius: 99, height: 6, width: 6 }} />
                <div style={{ background: '#F386A1', borderRadius: 99, height: 6, width: 6 }} />
              </div>
              <span>feedbacks.dev</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: 66, fontWeight: 700, letterSpacing: -3, lineHeight: 1.0 }}>
                Find what users need.
              </div>
              <div style={{ display: 'flex', fontSize: 66, fontWeight: 700, letterSpacing: -3, lineHeight: 1.0, marginTop: 4 }}>
                Ship from live signals.
              </div>
              <div style={{ color: '#555555', display: 'flex', fontSize: 25, lineHeight: 1.4, marginTop: 22 }}>
                Flight-Recorder widget, MRR-ranked signals, and Hosted Remote MCP.
              </div>
            </div>

            <div style={{ alignItems: 'center', display: 'flex', fontSize: 21, justifyContent: 'space-between', color: '#1E1E1E' }}>
              <span>$0 Free Forever · $19/mo Pro Flat</span>
              <span style={{ background: '#F386A1', border: '2px solid #1E1E1E', fontWeight: 700, padding: '6px 14px' }}>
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
